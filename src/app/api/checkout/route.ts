import { createHash } from "node:crypto";
import { z } from "zod";
import {
  addressSchema,
  emailSchema,
  linesSchema,
  methodSchema,
  reply,
  requestBody,
  sameOrigin,
} from "../../../lib/commerce-request";
import { paymentSchema, razorpay, signed } from "../../../lib/razorpay";
import {
  checkoutConfigured,
  checkoutOpen,
  razorpayConfigured,
  serviceDatabase,
  sessionDatabase,
} from "../../../lib/supabase/server";

const proofFields = { key: z.uuid(), token: z.uuid() };
const quote = z.object({
  action: z.literal("quote"),
  lines: linesSchema,
  pin: addressSchema.shape.pin,
  method: methodSchema,
});
const place = z.object({
  action: z.literal("place"),
  ...proofFields,
  lines: linesSchema,
  address: addressSchema,
  email: emailSchema,
  method: methodSchema,
  expectedTotal: z.number().int().positive().max(100000000),
});
const status = z.object({ action: z.literal("status"), ...proofFields });
const verify = z.object({
  action: z.literal("verify"),
  ...proofFields,
  paymentId: z
    .string()
    .regex(/^pay_\w+$/)
    .max(100),
  signature: z.string().regex(/^[0-9a-f]{64}$/i),
});
const payloadSchema = z.discriminatedUnion("action", [
  quote,
  place,
  status,
  verify,
]);
const safeErrors: Record<string, string> = {
  STOCK_UNAVAILABLE: "An item is out of stock or is no longer available.",
  DELIVERY_UNAVAILABLE:
    "Delivery or this payment method is unavailable for that PIN code.",
  PRICE_CHANGED: "The total changed. Review an updated quote before ordering.",
  CHECKOUT_CONFLICT:
    "This checkout has already been submitted with different details.",
  INVALID_CHECKOUT: "The checkout is invalid.",
};

export async function POST(request: Request) {
  if (!sameOrigin(request)) return reply({ error: "Invalid origin." }, 403);
  if (!checkoutConfigured)
    return reply({ error: "Checkout is unavailable." }, 503);
  const parsed = payloadSchema.safeParse(await requestBody(request));
  if (!parsed.success)
    return reply({ error: "Check your checkout details." }, 400);
  const value = parsed.data;
  if (!checkoutOpen && (value.action === "place" || value.action === "quote")) {
    return reply({ error: "Checkout is closed." }, 503);
  }
  const db = serviceDatabase();

  if (value.action === "quote") {
    if (value.method === "razorpay" && !razorpayConfigured)
      return reply({ error: "Online payment is unavailable." }, 503);
    const { data, error } = await db.rpc("quote_order", {
      p_lines: value.lines,
      p_pin: value.pin,
      p_method: value.method,
    });
    return error
      ? reply(
          {
            error:
              safeErrors[error.message] ?? "Could not price this checkout.",
          },
          409,
        )
      : reply({
          subtotal: data.subtotal,
          shipping: data.shipping,
          total: data.total,
        });
  }

  const hash = createHash("sha256").update(value.token).digest("hex");
  if (value.action === "status" || value.action === "verify") {
    const { data: order, error } = await db
      .from("orders")
      .select("id,status,total_paise")
      .eq("checkout_key", value.key)
      .eq("guest_token_hash", hash)
      .maybeSingle();
    if (error) return reply({ error: "Could not check this order." }, 502);
    if (!order) return reply({ error: "Order not found." }, 404);
    if (value.action === "status" || order.status !== "awaiting_payment")
      return reply({ id: order.id, status: order.status });
    if (!razorpayConfigured)
      return reply({ error: "Online payment is unavailable." }, 503);
    const { data: payment } = await db
      .from("payments")
      .select("gateway_order_id")
      .eq("order_id", order.id)
      .maybeSingle();
    if (
      !payment?.gateway_order_id ||
      !signed(
        process.env.RAZORPAY_KEY_SECRET!,
        `${payment.gateway_order_id}|${value.paymentId}`,
        value.signature,
      )
    ) {
      return reply({ error: "Payment could not be verified." }, 400);
    }
    try {
      const response = await razorpay(`/payments/${value.paymentId}`);
      if (!response.ok)
        return reply({ id: order.id, status: "awaiting_payment" }, 202);
      const captured = paymentSchema.safeParse(await response.json());
      if (
        !captured.success ||
        captured.data.order_id !== payment.gateway_order_id ||
        captured.data.amount !== order.total_paise
      ) {
        return reply({ id: order.id, status: "awaiting_payment" }, 202);
      }
      const { error: captureError } = await db.rpc("capture_order_payment", {
        p_event: `checkout:${captured.data.id}`,
        p_gateway: captured.data.order_id,
        p_payment: captured.data.id,
        p_amount: captured.data.amount,
      });
      return captureError
        ? reply(
            {
              error:
                "Could not confirm payment. Check your order status again.",
            },
            502,
          )
        : reply({ id: order.id, status: "confirmed" });
    } catch {
      return reply({ id: order.id, status: "awaiting_payment" }, 202);
    }
  }

  if (value.method === "razorpay" && !razorpayConfigured)
    return reply({ error: "Online payment is unavailable." }, 503);
  const session = await sessionDatabase();
  const {
    data: { user },
  } = await session.auth.getUser();
  const fingerprint = createHash("sha256")
    .update(
      JSON.stringify([
        value.email,
        value.address,
        value.method,
        value.expectedTotal,
        [...value.lines].sort((a, b) =>
          a.variant_id.localeCompare(b.variant_id),
        ),
      ]),
    )
    .digest("hex");
  const { data: order, error } = await db.rpc("place_order", {
    p_key: value.key,
    p_token_hash: hash,
    p_request_hash: fingerprint,
    p_user: user?.id ?? null,
    p_email: value.email,
    p_address: value.address,
    p_method: value.method,
    p_lines: value.lines,
    p_expected_total: value.expectedTotal,
  });
  if (error)
    return reply(
      { error: safeErrors[error.message] ?? "Could not place the order." },
      409,
    );
  if (value.method === "cod" || order.status !== "awaiting_payment")
    return reply({ id: order.id, status: order.status, total: order.total });

  let gateway = order.gateway as string | null;
  if (!gateway && order.created) {
    try {
      const response = await razorpay("/orders", {
        amount: order.total,
        currency: "INR",
        receipt: order.id,
      });
      if (response.ok) {
        const result = z
          .object({ id: z.string().regex(/^order_\w+$/) })
          .safeParse(await response.json());
        if (result.success) {
          const { error: linkError } = await db
            .from("payments")
            .update({ gateway_order_id: result.data.id })
            .eq("order_id", order.id)
            .is("gateway_order_id", null);
          if (!linkError) gateway = result.data.id;
        }
      } else if (
        response.status === 400 ||
        response.status === 401 ||
        response.status === 403
      ) {
        const { error: cancelError } = await db.rpc("cancel_unpaid_order", {
          p_order: order.id,
        });
        if (!cancelError)
          return reply({
            id: order.id,
            status: "cancelled",
            total: order.total,
          });
      }
    } catch {
      // An uncertain gateway response needs reconciliation before another gateway order can be created.
    }
  }
  if (!gateway)
    return reply(
      { id: order.id, status: "awaiting_payment", total: order.total },
      202,
    );
  return reply({
    id: order.id,
    status: order.status,
    total: order.total,
    gateway,
    publicKey: process.env.RAZORPAY_KEY_ID,
  });
}
