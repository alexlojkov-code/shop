"use server";
import { randomBytes } from "node:crypto";
import { and, eq, inArray, sql } from "drizzle-orm";
import { refresh } from "next/cache";
import { db, schema as s } from "@/db";
import { cleanQty } from "@/lib/pricing";
import { roomSchema, type Room } from "@/lib/room";
import { getUser } from "@/lib/session";
import { resolveCart, setLine } from "@/server/cart";

export type SaveResult = { ok: true; token: string } | { ok: false; error: "auth" | "invalid" | "limit" };

/** Сохранить комнату. Схема проверяется на сервере, товары — только существующие активные. */
export async function saveRoom(input: unknown, existingToken?: string | null): Promise<SaveResult> {
  const user = await getUser();
  if (!user) return { ok: false, error: "auth" };
  const parsed = roomSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const room: Room = parsed.data;
  const ids = [room.mats.floor, room.mats.ceiling, ...room.mats.walls].filter((x): x is number => !!x);
  if (ids.length) {
    const found = await db.select({ id: s.products.id }).from(s.products)
      .where(and(inArray(s.products.id, [...new Set(ids)]), eq(s.products.status, "active")));
    if (found.length !== new Set(ids).size) return { ok: false, error: "invalid" };
  }
  if (existingToken && /^[A-Za-z0-9_-]{16,32}$/.test(existingToken)) {
    const upd = await db.update(s.projects).set({ scene: room, updatedAt: new Date() })
      .where(and(eq(s.projects.shareToken, existingToken), eq(s.projects.userId, user.id)))
      .returning({ token: s.projects.shareToken });
    if (upd.length) return { ok: true, token: upd[0].token };
  }
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(s.projects).where(eq(s.projects.userId, user.id));
  if (n >= 50) return { ok: false, error: "limit" };
  const token = randomBytes(12).toString("base64url");
  await db.insert(s.projects).values({ kind: "room", userId: user.id, shareToken: token, scene: room });
  return { ok: true, token };
}

/** «Всё в корзину» из сметы. Количество — то, что посчитал калькулятор; цены корзина берёт из базы. */
export async function addManyToCart(items: { productId: number; qty: number }[]): Promise<{ ok: boolean; added: number }> {
  if (!Array.isArray(items) || items.length === 0 || items.length > 20) return { ok: false, added: 0 };
  const cartId = await resolveCart(true);
  let added = 0;
  for (const it of items) {
    const qty = cleanQty(it?.qty);
    const pid = Number(it?.productId);
    if (!qty || !Number.isInteger(pid) || pid < 1) continue;
    if (await setLine(cartId!, pid, qty, "add")) added++;
  }
  refresh();
  return { ok: added > 0, added };
}
