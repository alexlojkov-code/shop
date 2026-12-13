import "server-only";
import { and, asc, eq, sql } from "drizzle-orm";
import { db, dbReady, schema as s } from "@/db";

/**
 * Доступ к админке = роль admin. Выдаёт и снимает её только другой администратор, по почте.
 * Выдаём только уже зарегистрированным: пока почта не подтверждается письмом, «заранее вписанную»
 * почту мог бы первым зарегистрировать посторонний и получить админку.
 */
export class AdminError extends Error {
  constructor(public code: "notFound" | "blocked" | "already" | "self" | "last") { super(code); }
}

export async function listAdmins() {
  await dbReady();
  return db.select({ id: s.user.id, name: s.user.name, email: s.user.email, createdAt: s.user.createdAt })
    .from(s.user).where(eq(s.user.role, "admin")).orderBy(asc(s.user.createdAt));
}

export async function grantAdmin(email: string) {
  await dbReady();
  const [u] = await db.select({ id: s.user.id, name: s.user.name, role: s.user.role, blocked: s.user.blocked })
    .from(s.user).where(sql`lower(${s.user.email}) = ${email.toLowerCase()}`);
  if (!u) throw new AdminError("notFound");
  if (u.blocked) throw new AdminError("blocked");
  if (u.role === "admin") throw new AdminError("already");
  await db.update(s.user).set({ role: "admin", updatedAt: new Date() }).where(eq(s.user.id, u.id));
  return u.name;
}

export async function revokeAdmin(targetId: string, byId: string) {
  if (targetId === byId) throw new AdminError("self");
  await dbReady();
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(s.user).where(eq(s.user.role, "admin"));
  if (n <= 1) throw new AdminError("last");
  await db.update(s.user).set({ role: "buyer", updatedAt: new Date() })
    .where(and(eq(s.user.id, targetId), eq(s.user.role, "admin")));
}
