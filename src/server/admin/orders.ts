import "server-only";
import { and, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { db, dbReady, schema as s } from "@/db";

export const ORDER_STATUSES = s.orderStatusEnum.enumValues;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** Куда можно перевести заказ из каждого статуса. «Выполнен» и «Отменён» — конечные. */
export const NEXT_STATUS: Record<OrderStatus, OrderStatus[]> = {
  new: ["confirmed", "awaiting_payment", "cancelled"],
  awaiting_payment: ["paid", "cancelled"],
  paid: ["confirmed", "cancelled"],
  confirmed: ["delivering", "cancelled"],
  delivering: ["done", "cancelled"],
  done: [],
  cancelled: [],
};

export class StatusError extends Error { constructor(public code: "transition" | "notFound") { super(code); } }

export const ORDERS_PAGE = 30;

export async function listOrdersAdmin(f: { status?: OrderStatus; q?: string; page: number }) {
  await dbReady();
  const where: SQL[] = [];
  if (f.status) where.push(eq(s.orders.status, f.status));
  if (f.q) {
    const digits = f.q.replace(/\D/g, "");
    const or_: SQL[] = [ilike(s.user.email, `%${f.q.replace(/[\\%_]/g, "\\$&")}%`), ilike(s.user.name, `%${f.q.replace(/[\\%_]/g, "\\$&")}%`)];
    if (/^\d{1,9}$/.test(f.q.trim())) or_.push(eq(s.orders.id, Number(f.q.trim())));
    if (digits.length >= 4) or_.push(sql`regexp_replace(${s.orders.phone}, '\\D', '', 'g') like ${`%${digits}%`}`);
    where.push(or(...or_)!);
  }
  const cond = where.length ? and(...where) : undefined;
  const [rows, [{ n }]] = await Promise.all([
    db.select({
      id: s.orders.id, status: s.orders.status, total: s.orders.totalUzs, createdAt: s.orders.createdAt,
      phone: s.orders.phone, paymentMethod: s.orders.paymentMethod, kitId: s.orders.kitId,
      buyer: s.user.name, email: s.user.email,
      items: sql<number>`(select count(*)::int from order_items oi where oi.order_id = "orders"."id")`,
    }).from(s.orders).leftJoin(s.user, eq(s.user.id, s.orders.buyerId))
      .where(cond).orderBy(desc(s.orders.id)).limit(ORDERS_PAGE).offset((f.page - 1) * ORDERS_PAGE),
    db.select({ n: sql<number>`count(*)::int` }).from(s.orders).leftJoin(s.user, eq(s.user.id, s.orders.buyerId)).where(cond),
  ]);
  return { rows, total: n, pages: Math.max(1, Math.ceil(n / ORDERS_PAGE)) };
}

export async function getOrderAdmin(id: number) {
  await dbReady();
  const [row] = await db.select({ order: s.orders, buyer: { id: s.user.id, name: s.user.name, email: s.user.email, phone: s.user.phone } })
    .from(s.orders).leftJoin(s.user, eq(s.user.id, s.orders.buyerId)).where(eq(s.orders.id, id)).limit(1);
  if (!row) return null;
  const [items, history, payments] = await Promise.all([
    db.select({ id: s.orderItems.id, name: s.orderItems.name, qty: s.orderItems.qty, price: s.orderItems.priceUzs, productId: s.orderItems.productId, sku: s.products.sku, slug: s.products.slug, stock: s.products.stock })
      .from(s.orderItems).innerJoin(s.products, eq(s.products.id, s.orderItems.productId))
      .where(eq(s.orderItems.orderId, id)).orderBy(s.orderItems.id),
    db.select({ action: s.auditLog.action, diff: s.auditLog.diff, createdAt: s.auditLog.createdAt, who: s.user.name })
      .from(s.auditLog).leftJoin(s.user, eq(s.user.id, s.auditLog.userId))
      .where(and(eq(s.auditLog.entity, "order"), eq(s.auditLog.entityId, String(id)))).orderBy(desc(s.auditLog.id)),
    db.select().from(s.payments).where(eq(s.payments.orderId, id)).orderBy(desc(s.payments.id)),
  ]);
  return { ...row, items, history, payments };
}

/**
 * Смена статуса. Проверяем переход и меняем атомарно (UPDATE … WHERE status = прежний),
 * чтобы два менеджера не перевели заказ одновременно. Отмена возвращает товар на склад.
 */
export async function setOrderStatus(id: number, to: OrderStatus): Promise<OrderStatus> {
  await dbReady();
  return db.transaction(async (tx) => {
    const [o] = await tx.select({ status: s.orders.status }).from(s.orders).where(eq(s.orders.id, id)).limit(1);
    if (!o) throw new StatusError("notFound");
    if (!NEXT_STATUS[o.status].includes(to)) throw new StatusError("transition");
    const done = await tx.update(s.orders).set({ status: to, updatedAt: new Date() })
      .where(and(eq(s.orders.id, id), eq(s.orders.status, o.status))).returning({ id: s.orders.id });
    if (!done.length) throw new StatusError("transition");
    if (to === "cancelled") {
      const items = await tx.select({ productId: s.orderItems.productId, qty: s.orderItems.qty }).from(s.orderItems).where(eq(s.orderItems.orderId, id));
      for (const it of items) {
        await tx.update(s.products).set({ stock: sql`${s.products.stock} + ${Math.round(Number(it.qty))}`, updatedAt: new Date() })
          .where(eq(s.products.id, it.productId));
      }
    }
    return o.status;
  });
}
