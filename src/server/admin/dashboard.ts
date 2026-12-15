import "server-only";
import { and, desc, eq, gte, ne, sql } from "drizzle-orm";
import { db, dbReady, schema as s } from "@/db";

/** Начало суток по Ташкенту (UTC+5, без перехода на летнее время) в UTC. */
function tashkentDayStart(daysAgo = 0) {
  const shift = 5 * 3600_000, day = 86_400_000;
  return new Date(Math.floor((Date.now() + shift) / day) * day - shift - daysAgo * day);
}

export async function dashboardData() {
  await dbReady();
  const today = tashkentDayStart(0), week = tashkentDayStart(6);
  const sum = (from: Date) => db.select({ n: sql<number>`count(*)::int`, total: sql<number>`coalesce(sum(${s.orders.totalUzs}),0)::bigint` })
    .from(s.orders).where(and(gte(s.orders.createdAt, from), ne(s.orders.status, "cancelled")));
  const [[d], [w], byStatus, latest, [problems]] = await Promise.all([
    sum(today), sum(week),
    db.select({ status: s.orders.status, n: sql<number>`count(*)::int` }).from(s.orders).groupBy(s.orders.status),
    db.select({ id: s.orders.id, status: s.orders.status, total: s.orders.totalUzs, createdAt: s.orders.createdAt, buyer: s.user.name })
      .from(s.orders).leftJoin(s.user, eq(s.user.id, s.orders.buyerId)).orderBy(desc(s.orders.id)).limit(8),
    db.select({
      noPhoto: sql<number>`count(*) filter (where not exists (select 1 from product_images pi where pi.product_id = "products"."id"))::int`,
      noStock: sql<number>`count(*) filter (where ${s.products.stock} <= 0)::int`,
      noUz: sql<number>`count(*) filter (where coalesce(${s.products.name}->>'uz','') = '')::int`,
      hidden: sql<number>`count(*) filter (where ${s.products.status} <> 'active')::int`,
    }).from(s.products),
  ]);
  return {
    today: { orders: d.n, revenue: Number(d.total) },
    week: { orders: w.n, revenue: Number(w.total) },
    byStatus: Object.fromEntries(byStatus.map((r) => [r.status, r.n])) as Record<string, number>,
    latest, problems,
  };
}
