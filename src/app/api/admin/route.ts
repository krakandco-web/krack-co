import { z } from "zod";
import { reply, requestBody, sameOrigin } from "../../../lib/commerce-request";
import {
  checkoutConfigured,
  serviceDatabase,
  sessionDatabase,
} from "../../../lib/supabase/server";

const operations = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("inventory"),
    variantId: z.uuid(),
    onHand: z.number().int().min(0).max(1000000),
  }),
  z.object({
    action: z.literal("fulfillment"),
    orderId: z.uuid(),
    supplierId: z.uuid(),
    status: z.enum(["processing", "shipped", "delivered"]),
    carrier: z.string().trim().max(100).optional(),
    tracking: z.string().trim().max(160).optional(),
  }),
  z.object({ action: z.literal("cod"), orderId: z.uuid() }),
]);

async function administrator() {
  if (!checkoutConfigured) return null;
  const db = await sessionDatabase();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return null;
  const { data } = await db.rpc("is_store_admin");
  return data === true ? user.id : null;
}

export async function GET() {
  if (!(await administrator()))
    return reply({ error: "Administrator access required." }, 403);
  const db = serviceDatabase();
  const [orders, inventory] = await Promise.all([
    db
      .from("orders")
      .select(
        "id,status,total_paise,payment_method,created_at,email,address,order_fulfillments(supplier_id,status,carrier,tracking_number,suppliers(name)),payments(status)",
      )
      .order("created_at", { ascending: false })
      .limit(100),
    db
      .from("inventory")
      .select(
        "variant_id,on_hand,reserved,product_variants(sku,pack_size,products(name))",
      )
      .order("variant_id")
      .limit(200),
  ]);
  if (orders.error || inventory.error)
    return reply({ error: "Could not load store operations." }, 502);
  return reply({ orders: orders.data, inventory: inventory.data });
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return reply({ error: "Invalid origin." }, 403);
  const actor = await administrator();
  if (!actor) return reply({ error: "Administrator access required." }, 403);
  const parsed = operations.safeParse(await requestBody(request));
  if (!parsed.success) return reply({ error: "Invalid operation." }, 400);
  const op = parsed.data;
  const db = serviceDatabase();
  const result =
    op.action === "inventory"
      ? await db.rpc("adjust_inventory", {
          p_actor: actor,
          p_variant: op.variantId,
          p_on_hand: op.onHand,
        })
      : op.action === "cod"
        ? await db.rpc("record_cod_collection", {
            p_actor: actor,
            p_order: op.orderId,
          })
        : await db.rpc("update_fulfillment", {
            p_actor: actor,
            p_order: op.orderId,
            p_supplier: op.supplierId,
            p_status: op.status,
            p_carrier: op.carrier || null,
            p_tracking: op.tracking || null,
          });
  return result.error
    ? reply(
        {
          error:
            "The update was rejected. Check the order state, tracking details, or reserved stock.",
        },
        409,
      )
    : reply({ ok: true });
}
