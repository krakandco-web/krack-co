import "server-only";
import { checkoutConfigured, sessionDatabase } from "./supabase/server";

export type AdminAccess =
  | { mode: "supabase"; actorId: string }
  | { mode: "preview"; actorId: string }
  | null;

export async function requireAdmin(): Promise<AdminAccess> {
  if (!checkoutConfigured) {
    if (process.env.NODE_ENV !== "production") {
      return { mode: "preview", actorId: "preview-admin" };
    }
    return null;
  }
  const db = await sessionDatabase();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return null;
  const { data } = await db.rpc("is_store_admin");
  return data === true ? { mode: "supabase", actorId: user.id } : null;
}
