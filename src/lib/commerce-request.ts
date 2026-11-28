import "server-only";
import { z } from "zod";

export const emailSchema = z
  .email()
  .max(254)
  .transform((value) => value.trim().toLowerCase());
export const addressSchema = z.object({
  fullName: z.string().trim().min(1).max(160),
  phone: z
    .string()
    .trim()
    .regex(/^[+]?[0-9]{10,15}$/),
  line1: z.string().trim().min(1).max(160),
  line2: z.string().trim().max(160).default(""),
  city: z.string().trim().min(1).max(100),
  state: z.string().trim().min(1).max(100),
  pin: z.string().regex(/^[1-9][0-9]{5}$/),
});
export const linesSchema = z
  .array(
    z.object({
      variant_id: z.uuid(),
      quantity: z.number().int().min(1).max(99),
    }),
  )
  .min(1)
  .max(30)
  .refine(
    (lines) =>
      new Set(lines.map((line) => line.variant_id)).size === lines.length,
  );
export const methodSchema = z.enum(["cod", "razorpay"]);

export function siteOrigin(request: Request) {
  return new URL(process.env.NEXT_PUBLIC_SITE_URL || request.url).origin;
}

export function sameOrigin(
  request: Request,
  contentType = "application/json",
) {
  return (
    request.headers.get("origin") === siteOrigin(request) &&
    request.headers.get("content-type")?.split(";")[0] === contentType
  );
}

export async function requestBody(request: Request, maxBytes = 16384) {
  if (!request.body) return null;
  const reader = request.body.getReader();
  let size = 0;
  const decoder = new TextDecoder();
  let body = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return JSON.parse(body + decoder.decode()) as unknown;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        return null;
      }
      body += decoder.decode(value, { stream: true });
    }
  } catch {
    return null;
  }
}

export const noStore = { "Cache-Control": "no-store" };

export function reply(data: unknown, status = 200) {
  return Response.json(data, { status, headers: noStore });
}
