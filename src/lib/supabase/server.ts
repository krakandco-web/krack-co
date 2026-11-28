import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secret = process.env.SUPABASE_SECRET_KEY;

export const supabaseConfigured = Boolean(url && key);
export const checkoutConfigured = Boolean(url && key && secret);
export const checkoutOpen =
  checkoutConfigured && process.env.STORE_CHECKOUT_ENABLED === "true";
export const newsletterOpen =
  checkoutConfigured && process.env.NEWSLETTER_ENABLED === "true";
export const razorpayConfigured = Boolean(
  process.env.RAZORPAY_KEY_ID &&
  process.env.RAZORPAY_KEY_SECRET &&
  process.env.RAZORPAY_WEBHOOK_SECRET,
);

export function publicDatabase() {
  if (!url || !key) throw new Error("Supabase is not configured");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function serviceDatabase() {
  if (!url || !secret)
    throw new Error("Supabase server access is not configured");
  return createClient(url, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function sessionDatabase() {
  if (!url || !key) throw new Error("Supabase Auth is not configured");
  const jar = await cookies();
  return createServerClient(url, key, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (values) => {
        for (const { name, value, options } of values)
          jar.set(name, value, {
            ...options,
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
          });
      },
    },
  });
}
