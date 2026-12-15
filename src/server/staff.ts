import "server-only";
import { notFound } from "next/navigation";
import { db, dbReady, schema as s } from "@/db";
import { getUser, hasRole, type Role } from "@/lib/session";

/**
 * Персонал: продавец (менеджер магазина) и администратор.
 * Права проверяются на сервере в каждой странице и каждом действии — роль только из сессии.
 */
export type Staff = NonNullable<Awaited<ReturnType<typeof getUser>>>;
export type StaffLevel = Extract<Role, "seller" | "admin">;

export class ForbiddenError extends Error { constructor() { super("forbidden"); } }

/** Для страниц: нет прав — обычная 404, без намёка на админку. */
export async function staffPage(need: StaffLevel): Promise<Staff> {
  const user = await getUser();
  if (!user || !hasRole(user.role, need)) notFound();
  return user;
}

/** Для server actions: нет прав — исключение (форма просто не сработает). */
export async function requireStaff(need: StaffLevel): Promise<Staff> {
  const user = await getUser();
  if (!user || !hasRole(user.role, need)) throw new ForbiddenError();
  return user;
}

/** Секретный адрес админки (без слэшей). Пустой — админка выключена. */
export const adminPath = () => (process.env.ADMIN_PATH ?? "").replace(/^\/+|\/+$/g, "");

/** Запись в журнал действий. Ошибка журнала не должна ронять само действие. */
export async function audit(userId: string, action: string, entity: string, entityId?: string | number | null, diff?: unknown) {
  try {
    await dbReady();
    await db.insert(s.auditLog).values({
      userId, action, entity, entityId: entityId == null ? null : String(entityId), diff: diff ?? null,
    });
  } catch (e) {
    console.error("audit", e);
  }
}

/** Разница «было → стало» только по изменившимся полям (для журнала). */
export function changes<T extends Record<string, unknown>>(before: T, after: Partial<T>) {
  const out: Record<string, { from: unknown; to: unknown }> = {};
  for (const k of Object.keys(after)) {
    const a = before[k], b = after[k];
    if (JSON.stringify(a) !== JSON.stringify(b)) out[k] = { from: a, to: b };
  }
  return out;
}
