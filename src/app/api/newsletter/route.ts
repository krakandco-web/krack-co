import { z } from "zod";
import {
  emailSchema,
  reply,
  requestBody,
  sameOrigin,
} from "../../../lib/commerce-request";
import { newsletterOpen, serviceDatabase } from "../../../lib/supabase/server";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return reply({ error: "Invalid origin." }, 403);
  if (!newsletterOpen)
    return reply({ error: "Newsletter signups are not open yet." }, 503);
  const parsed = z
    .object({ email: emailSchema, consent: z.literal(true) })
    .safeParse(await requestBody(request, 2048));
  if (!parsed.success)
    return reply({ error: "Enter a valid email and confirm consent." }, 400);
  const { error } = await serviceDatabase()
    .from("newsletter_subscribers")
    .upsert(
      { email: parsed.data.email },
      { onConflict: "email", ignoreDuplicates: true },
    );
  return error
    ? reply({ error: "Could not save your signup." }, 502)
    : reply({ ok: true });
}
