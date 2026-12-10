import "server-only";
import { randomBytes } from "node:crypto";
import { and, eq, inArray, sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { db, schema as s } from "@/db";
import { getUser } from "@/lib/session";
import { sellPrice, sellUnit, MAX_QTY } from "@/lib/pricing";

const COOKIE = "shop_cart";
const ID_RE = /^[A-Za-z0-9_-]{24,64}$/;

async function guestCartId(): Promise<string | null> {
  const v = (await cookies()).get(COOKIE)?.value;
  return v && ID_RE.test(v) ? v : null;
}

/**
 * Корзина текущего посетителя. Вошедший — корзина по userId; гостевая из cookie при входе вливается в неё.
 * create=false — только читать (страницы), true — создать при необходимости (действия).
 */
export async function resolveCart(create: boolean): Promise<string | null> {
  const [user, guestId] = await Promise.all([getUser(), guestCartId()]);
  if (user) {
    let [own] = await db.select({ id: s.carts.id }).from(s.carts).where(eq(s.carts.userId, user.id)).limit(1);
    if (guestId && guestId !== own?.id) {
      const [guest] = await db.select().from(s.carts).where(eq(s.carts.id, guestId)).limit(1);
      if (guest && !guest.userId) {
        if (!own) {
          await db.update(s.carts).set({ userId: user.id, updatedAt: new Date() }).where(eq(s.carts.id, guestId));
          own = { id: guestId };
        } else {
          await mergeInto(guestId, own.id);
        }
      }
      if (create) (await cookies()).delete(COOKIE);
    }
    if (!own && create) {
      const id = randomBytes(18).toString("base64url");
      await db.insert(s.carts).values({ id, userId: user.id });
      own = { id };
    }
    return own?.id ?? null;
  }
  if (guestId) {
    const [g] = await db.select({ id: s.carts.id, userId: s.carts.userId }).from(s.carts).where(eq(s.carts.id, guestId)).limit(1);
    if (g && !g.userId) return g.id; // чужую (привязанную) корзину по cookie не отдаём
  }
  if (!create) return null;
  const id = randomBytes(18).toString("base64url");
  await db.insert(s.carts).values({ id });
  (await cookies()).set(COOKIE, id, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 60,
  });
  return id;
}

async function mergeInto(fromId: string, toId: string) {
  await db.transaction(async (tx) => {
    const items = await tx.select().from(s.cartItems).where(eq(s.cartItems.cartId, fromId));
    for (const it of items) {
      const [ex] = await tx.select().from(s.cartItems)
        .where(and(eq(s.cartItems.cartId, toId), eq(s.cartItems.productId, it.productId))).limit(1);
      if (ex) {
        const qty = Math.min(MAX_QTY, Number(ex.qty) + Number(it.qty));
        await tx.update(s.cartItems).set({ qty: String(qty) }).where(eq(s.cartItems.id, ex.id));
      } else {
        await tx.insert(s.cartItems).values({ cartId: toId, productId: it.productId, qty: it.qty });
      }
    }
    await tx.delete(s.carts).where(eq(s.carts.id, fromId));
  });
}

export type CartLine = {
  productId: number; slug: string; name: { ru: string; uz: string }; qty: number;
  unit: ReturnType<typeof sellUnit>; price: number; sum: number; stock: number; available: boolean;
  color: string | null; packSize: number | null; baseUnit: string;
};

/** Корзина с ценами из базы (не из браузера). */
export async function readCart(cartId: string | null): Promise<{ lines: CartLine[]; total: number; count: number }> {
  if (!cartId) return { lines: [], total: 0, count: 0 };
  const rows = await db.select({
    qty: s.cartItems.qty, p: s.products, color: s.productVisual.colorHex,
  })
    .from(s.cartItems)
    .innerJoin(s.products, eq(s.products.id, s.cartItems.productId))
    .leftJoin(s.productVisual, eq(s.productVisual.productId, s.products.id))
    .where(eq(s.cartItems.cartId, cartId))
    .orderBy(s.cartItems.id);
  const lines = rows.map(({ qty, p, color }) => {
    const q = Math.round(Number(qty));
    const price = sellPrice(p);
    const available = p.status === "active" && p.stock >= q;
    return {
      productId: p.id, slug: p.slug, name: p.name, qty: q, unit: sellUnit(p), price, sum: price * q,
      stock: p.stock, available, color, packSize: p.packSize ? Number(p.packSize) : null, baseUnit: p.unit,
    };
  });
  return {
    lines,
    total: lines.filter((l) => l.available).reduce((a, l) => a + l.sum, 0),
    count: lines.length,
  };
}

export async function cartCount(): Promise<number> {
  const id = await resolveCart(false);
  if (!id) return 0;
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(s.cartItems).where(eq(s.cartItems.cartId, id));
  return n;
}

export async function setLine(cartId: string, productId: number, qty: number, mode: "add" | "set") {
  const [p] = await db.select({ id: s.products.id }).from(s.products)
    .where(and(eq(s.products.id, productId), eq(s.products.status, "active"))).limit(1);
  if (!p) return false;
  const [ex] = await db.select().from(s.cartItems)
    .where(and(eq(s.cartItems.cartId, cartId), eq(s.cartItems.productId, productId))).limit(1);
  const next = Math.min(MAX_QTY, mode === "add" ? Number(ex?.qty ?? 0) + qty : qty);
  if (ex) await db.update(s.cartItems).set({ qty: String(next) }).where(eq(s.cartItems.id, ex.id));
  else await db.insert(s.cartItems).values({ cartId, productId, qty: String(next) });
  await db.update(s.carts).set({ updatedAt: new Date() }).where(eq(s.carts.id, cartId));
  return true;
}

export async function removeLines(cartId: string, productIds?: number[]) {
  await db.delete(s.cartItems).where(productIds
    ? and(eq(s.cartItems.cartId, cartId), inArray(s.cartItems.productId, productIds))
    : eq(s.cartItems.cartId, cartId));
}
