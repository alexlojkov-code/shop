"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getUser, hasRole } from "@/lib/session";
import { AdminError, grantAdmin, revokeAdmin } from "@/server/admins";
import { audit } from "@/server/staff";

export type AdminsState = {
  ok?: "granted" | "revoked";
  name?: string;
  error?: "email" | "notFound" | "blocked" | "already" | "self" | "last" | "generic";
  email?: string;
} | null;

/** Права проверяем на сервере при каждом действии: роль — только из сессии. */
async function requireAdmin() {
  const user = await getUser();
  if (!user || !hasRole(user.role, "admin")) throw new Error("forbidden");
  return user;
}

export async function addAdmin(_prev: AdminsState, form: FormData): Promise<AdminsState> {
  const me = await requireAdmin();
  const email = String(form.get("email") ?? "").trim().slice(0, 254);
  if (!z.email().safeParse(email).success) return { error: "email", email };
  try {
    const name = await grantAdmin(email);
    await audit(me.id, "grant", "admin", null, { email: email.toLowerCase() });
    revalidatePath("/", "layout");
    return { ok: "granted", name };
  } catch (e) {
    if (e instanceof AdminError) return { error: e.code, email };
    console.error("addAdmin", e);
    return { error: "generic", email };
  }
}

export async function removeAdmin(_prev: AdminsState, form: FormData): Promise<AdminsState> {
  const me = await requireAdmin();
  const id = String(form.get("id") ?? "");
  try {
    await revokeAdmin(id, me.id);
    await audit(me.id, "revoke", "admin", id);
    revalidatePath("/", "layout");
    return { ok: "revoked" };
  } catch (e) {
    if (e instanceof AdminError) return { error: e.code };
    console.error("removeAdmin", e);
    return { error: "generic" };
  }
}
