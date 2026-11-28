import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

export const paymentSchema = z.object({
  id: z.string().regex(/^pay_\w+$/),
  order_id: z.string().regex(/^order_\w+$/),
  amount: z.number().int().positive(),
  currency: z.literal("INR"),
  status: z.literal("captured"),
});

export function signed(
  secret: string,
  payload: string,
  signature: string | null,
) {
  if (!signature || !/^[a-f0-9]{64}$/i.test(signature)) return false;
  return timingSafeEqual(
    Buffer.from(signature, "hex"),
    createHmac("sha256", secret).update(payload).digest(),
  );
}

export async function razorpay(path: string, body?: unknown) {
  return fetch(`https://api.razorpay.com/v1${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: `Basic ${Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString("base64")}`,
      "Content-Type": "application/json",
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(12000),
    cache: "no-store",
  });
}
