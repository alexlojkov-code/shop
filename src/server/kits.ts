import "server-only";
import { and, asc, eq, gte, sql } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { sellPrice, sellUnit } from "@/lib/pricing";
import { OrderError } from "./orders";

export async function activeKits() {
  return db.select({ slug: s.kits.slug, name: s.kits.name, priceUzs: s.kits.priceUzs, oldPriceUzs: s.kits.oldPriceUzs, images: s.kits.images })
    .from(s.kits).where(eq(s.kits.active, true)).orderBy(asc(s.kits.id));
}

export async function getKit(slug: string) {
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) return null;
  const [kit] = await db.select().from(s.kits).where(and(eq(s.kits.slug, slug), eq(s.kits.active, true)));
  if (!kit) return null;
  const rows = await db.select({ qty: s.kitItems.qty, p: s.products })
    .from(s.kitItems).innerJoin(s.products, eq(s.products.id, s.kitItems.productId))
    .where(eq(s.kitItems.kitId, kit.id)).orderBy(asc(s.products.id));
  const items = rows.map(({ qty, p }) => ({
    qty, id: p.id, slug: p.slug, name: p.name, stock: p.stock, active: p.status === "active",
    sellUnit: sellUnit(p), sellPrice: sellPrice(p),
  }));
  return { kit, items, regular: items.reduce((a, i) => a + i.sellPrice * i.qty, 0) };
}

/** Комплекты, в которые входит товар — для ссылки со страницы товара. */
export async function kitsWithProduct(productId: number) {
  return db.select({ slug: s.kits.slug, name: s.kits.name, priceUzs: s.kits.priceUzs })
    .from(s.kitItems).innerJoin(s.kits, eq(s.kits.id, s.kitItems.kitId))
    .where(and(eq(s.kitItems.productId, productId), eq(s.kits.active, true)));
}

export async function hasClaimedKit(userId: string, kitId: number) {
  const [row] = await db.select({ id: s.orders.id }).from(s.orders)
    .where(and(eq(s.orders.buyerId, userId), eq(s.orders.kitId, kitId))).limit(1);
  return row?.id ?? null;
}

export class KitError extends Error {
  constructor(public code: "already" | "notFree") { super(code); }
}

/**
 * Заказ акционного комплекта (цена 0). Цена и состав — из базы; один заказ на покупателя держит
 * уникальный индекс order_kit_once, поэтому два параллельных запроса не дадут двух комплектов.
 */
export async function claimFreeKit(opts: { slug: string; userId: string; phone: string; address: string; comment: string | null }) {
  const data = await getKit(opts.slug);
  if (!data) throw new OrderError("empty");
  if (data.kit.priceUzs !== 0) throw new KitError("notFree");
  if (await hasClaimedKit(opts.userId, data.kit.id)) throw new KitError("already");
  try {
    return await db.transaction(async (tx) => {
      for (const it of data.items) {
        if (!it.active) throw new OrderError("stock");
        const took = await tx.update(s.products)
          .set({ stock: sql`${s.products.stock} - ${it.qty}`, updatedAt: new Date() })
          .where(and(eq(s.products.id, it.id), gte(s.products.stock, it.qty)))
          .returning({ id: s.products.id });
        if (!took.length) throw new OrderError("stock");
      }
      const [order] = await tx.insert(s.orders).values({
        buyerId: opts.userId, status: "new", totalUzs: 0, paymentMethod: "promo", kitId: data.kit.id,
        deliveryAddress: opts.address, phone: opts.phone, comment: opts.comment,
      }).returning({ id: s.orders.id });
      await tx.insert(s.orderItems).values(data.items.map((i) => ({
        orderId: order.id, productId: i.id, name: i.name, qty: String(i.qty), priceUzs: 0,
      })));
      return order.id;
    });
  } catch (e) {
    // 23505 — сработал уникальный индекс: параллельный запрос успел первым.
    const code = (e as { code?: string; cause?: { code?: string } })?.cause?.code ?? (e as { code?: string })?.code;
    if (code === "23505") throw new KitError("already");
    throw e;
  }
}
