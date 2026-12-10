import "server-only";
import { headers } from "next/headers";
import { auth } from "./auth";
import { dbReady } from "@/db";

export type Role = "buyer" | "seller" | "admin";

/** Текущая сессия или null. Роль берём только из базы через сессию — никогда из запроса. */
export async function getSession() {
  await dbReady();
  return auth.api.getSession({ headers: await headers() });
}

export async function getUser() {
  const s = await getSession();
  if (!s || (s.user as { blocked?: boolean }).blocked) return null;
  return { ...s.user, role: ((s.user as { role?: string }).role ?? "buyer") as Role };
}

/** Есть ли у роли доступ: admin ⊃ seller ⊃ buyer. */
export function hasRole(role: Role | undefined, need: Role) {
  const rank: Record<Role, number> = { buyer: 0, seller: 1, admin: 2 };
  return role != null && rank[role] >= rank[need];
}
