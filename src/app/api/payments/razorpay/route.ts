import { z } from "zod";
import { reply } from "../../../../lib/commerce-request";
import { paymentSchema, signed } from "../../../../lib/razorpay";
import {
  checkoutConfigured,
  serviceDatabase,
} from "../../../../lib/supabase/server";

export async function POST(request: Request) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!checkoutConfigured || !secret)
    return reply({ error: "Webhook unavailable." }, 503);
  const body = await request.text();
  if (Buffer.byteLength(body) > 131072)
    return reply({ error: "Payload too large." }, 413);
  if (!signed(secret, body, request.headers.get("x-razorpay-signature")))
    return reply({ error: "Invalid signature." }, 401);
  let event: unknown;
  try {
    event = JSON.parse(body);
  } catch {
    return reply({ error: "Invalid event." }, 400);
  }
  const header = z.object({ event: z.string() }).safeParse(event);
  if (!header.success) return reply({ error: "Invalid event." }, 400);
  if (header.data.event !== "payment.captured") return reply({ ok: true });
  const parsed = z
    .object({
      payload: z.object({ payment: z.object({ entity: paymentSchema }) }),
    })
    .safeParse(event);
  const eventId = request.headers.get("x-razorpay-event-id");
  if (!parsed.success || !eventId || eventId.length > 160)
    return reply({ error: "Invalid captured payment." }, 400);
  const payment = parsed.data.payload.payment.entity;
  const { error } = await serviceDatabase().rpc("capture_order_payment", {
    p_event: eventId,
    p_gateway: payment.order_id,
    p_payment: payment.id,
    p_amount: payment.amount,
  });
  return error
    ? reply({ error: "Could not reconcile payment." }, 503)
    : reply({ ok: true });
}
