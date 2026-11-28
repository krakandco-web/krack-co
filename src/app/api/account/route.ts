import { z } from "zod";
import {
  addressSchema,
  emailSchema,
  reply,
  requestBody,
  sameOrigin,
  siteOrigin,
} from "../../../lib/commerce-request";
import {
  sessionDatabase,
  supabaseConfigured,
} from "../../../lib/supabase/server";

const credentials = z.object({
  action: z.enum([
    "sign-in",
    "register",
    "sign-out",
    "recover",
    "change-password",
  ]),
  email: emailSchema.optional(),
  password: z.string().max(128).optional(),
});
const save = addressSchema.extend({ action: z.literal("save") });

export async function GET() {
  if (!supabaseConfigured)
    return reply({ error: "Account service unavailable." }, 503);
  const database = await sessionDatabase();
  const {
    data: { user },
  } = await database.auth.getUser();
  if (!user) return reply({ user: null });

  const [address, orders, adminCheck] = await Promise.all([
    database
      .from("addresses")
      .select("full_name,phone,line1,line2,city,state,pin")
      .eq("user_id", user.id)
      .maybeSingle(),
    database
      .from("orders")
      .select(
        "id,status,total_paise,created_at,payment_method,order_fulfillments(status,carrier,tracking_number),payments(status)",
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(30),
    database.rpc("is_store_admin"),
  ]);
  if (address.error || orders.error)
    return reply({ error: "Could not load your account." }, 502);
  const { full_name, ...delivery } = address.data ?? {};
  return reply({
    user: { email: user.email },
    isAdmin: adminCheck.data === true,
    address: address.data ? { ...delivery, fullName: full_name } : null,
    orders: orders.data,
  });
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return reply({ error: "Invalid origin." }, 403);
  if (!supabaseConfigured)
    return reply({ error: "Account service unavailable." }, 503);
  const payload = await requestBody(request);
  const database = await sessionDatabase();

  const update = save.safeParse(payload);
  if (
    update.success ||
    (typeof payload === "object" &&
      payload !== null &&
      "action" in payload &&
      payload.action === "clear")
  ) {
    const {
      data: { user },
    } = await database.auth.getUser();
    if (!user)
      return reply({ error: "Sign in to manage your delivery details." }, 401);
    if (!update.success) {
      const { error } = await database
        .from("addresses")
        .delete()
        .eq("user_id", user.id);
      return error
        ? reply({ error: "Could not clear the address." }, 502)
        : reply({ ok: true });
    }
    const { fullName, action: _action, ...address } = update.data;
    void _action;
    const { error } = await database
      .from("addresses")
      .upsert(
        { ...address, full_name: fullName, user_id: user.id },
        { onConflict: "user_id" },
      );
    return error
      ? reply({ error: "Could not save the address." }, 502)
      : reply({ ok: true });
  }

  const parsed = credentials.safeParse(payload);
  if (!parsed.success)
    return reply({ error: "Check the account details and try again." }, 400);
  const { action, email, password } = parsed.data;
  if (action === "recover") {
    if (!email) return reply({ error: "Enter a valid email address." }, 400);
    await database.auth.resetPasswordForEmail(email, {
      redirectTo: `${siteOrigin(request)}/auth/confirm?recovery=1`,
    });
    return reply({
      message:
        "If an account exists for that address, check your inbox for a reset link.",
    });
  }
  if (action === "change-password") {
    const {
      data: { user },
    } = await database.auth.getUser();
    if (!user)
      return reply({ error: "Open a valid password reset link first." }, 401);
    if (!password || password.length < 8)
      return reply(
        { error: "Choose a password with at least eight characters." },
        400,
      );
    const { error } = await database.auth.updateUser({ password });
    return error
      ? reply({ error: "Could not change the password." }, 400)
      : reply({ message: "Password updated." });
  }
  if (action === "sign-out") {
    const { error } = await database.auth.signOut({ scope: "local" });
    return error
      ? reply({ error: "Could not sign out." }, 502)
      : reply({ ok: true });
  }
  if (!email || !password || (action === "register" && password.length < 8))
    return reply({ error: "Enter an email and a valid password." }, 400);
  const result =
    action === "register"
      ? await database.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${siteOrigin(request)}/auth/confirm` },
        })
      : await database.auth.signInWithPassword({ email, password });
  if (result.error)
    return reply(
      {
        error:
          action === "sign-in"
            ? "Could not sign in. Check your credentials or verify your email."
            : "Could not register. Check your details and try again.",
      },
      400,
    );
  return reply({
    signedIn: Boolean(result.data.session),
    message: result.data.session
      ? "Signed in."
      : "Check your email to confirm your account.",
  });
}
