import { NextResponse } from "next/server";
import { siteOrigin } from "../../../lib/commerce-request";
import {
  sessionDatabase,
  supabaseConfigured,
} from "../../../lib/supabase/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const destination = new URL("/account", siteOrigin(request));
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const recovery =
    url.searchParams.get("recovery") === "1" ||
    url.searchParams.get("type") === "recovery";
  if (supabaseConfigured && (code || tokenHash)) {
    const database = await sessionDatabase();
    const { error } = tokenHash
      ? await database.auth.verifyOtp({
          token_hash: tokenHash,
          type: recovery ? "recovery" : "email",
        })
      : await database.auth.exchangeCodeForSession(code!);
    if (!error) {
      if (recovery) destination.searchParams.set("recovery", "1");
      return NextResponse.redirect(destination);
    }
  }
  destination.searchParams.set("confirmation", "failed");
  return NextResponse.redirect(destination);
}
