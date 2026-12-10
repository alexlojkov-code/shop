import "server-only";
import { and, desc, eq, gte, sql } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { sellPrice } from "@/lib/pricing";

export class OrderError extends Error {
  constructor(public code: "empty" | "stock" | "rate") { super(code); }
}

/**
 * Заказ из корзины. Цены и наличие — только из базы, остаток списывается атомарно
 * (UPDATE … WHERE stock >= qty), чтобы два одновременных заказа не ушли в минус.
 */
export async function createOrderFromCart(opts: {
  cartId: string; userId: string; phone: string; address: string; comment: string | null;
}): Promise<number> {
  const hourAgo = new Date(Date.now() - 60 * 60 * 1000);
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(s.orders)
    .where(and(eq(s.orders.buyerId, opts.userId), gte(s.orders.createdAt, hourAgo)));
  if (n >= 10) throw new OrderError("rate");

  return db.transaction(async (tx) => {
    const rows = await tx.select({ qty: s.cartItems.qty, p: s.products })
      .from(s.cartItems)
      .innerJoin(s.products, eq(s.products.id, s.cartItems.productId))
      .where(eq(s.cartItems.cartId, opts.cartId));
    if (!rows.length) throw new OrderError("empty");

    let total = 0;
    const items: { productId: number; name: { ru: string; uz: string }; qty: number; price: number }[] = [];
    for (const { qty, p } of rows) {
      const q = Math.round(Number(qty));
      if (p.status !== "active" || q < 1) throw new OrderError("stock");
      const took = await tx.update(s.products)
        .set({ stock: sql`${s.products.stock} - ${q}`, updatedAt: new Date() })
        .where(and(eq(s.products.id, p.id), gte(s.products.stock, q)))
        .returning({ id: s.products.id });
      if (!took.length) throw new OrderError("stock");
      const price = sellPrice(p);
      total += price * q;
      items.push({ productId: p.id, name: p.name, qty: q, price });
    }

    const [order] = await tx.insert(s.orders).values({
      buyerId: opts.userId, status: "new", totalUzs: total, paymentMethod: "on_delivery",
      deliveryAddress: opts.address, phone: opts.phone, comment: opts.comment,
    }).returning({ id: s.orders.id });
    await tx.insert(s.orderItems).values(items.map((i) => ({
      orderId: order.id, productId: i.productId, name: i.name, qty: String(i.qty), priceUzs: i.price,
    })));
    await tx.delete(s.cartItems).where(eq(s.cartItems.cartId, opts.cartId));
    return order.id;
  });
}

export async function listOrders(userId: string) {
  return db.select({ id: s.orders.id, status: s.orders.status, total: s.orders.totalUzs, createdAt: s.orders.createdAt })
    .from(s.orders).where(eq(s.orders.buyerId, userId)).orderBy(desc(s.orders.id)).limit(50);
}

/** Заказ только своего покупателя (или для продавца/админа — любой). */
export async function getOrder(id: number, viewer: { id: string; canSeeAll: boolean }) {
  const [order] = await db.select().from(s.orders).where(eq(s.orders.id, id)).limit(1);
  if (!order || (!viewer.canSeeAll && order.buyerId !== viewer.id)) return null;
  const items = await db.select({ name: s.orderItems.name, qty: s.orderItems.qty, price: s.orderItems.priceUzs, slug: s.products.slug })
    .from(s.orderItems).innerJoin(s.products, eq(s.products.id, s.orderItems.productId))
    .where(eq(s.orderItems.orderId, id)).orderBy(s.orderItems.id);
  return { order, items };
}
