import "server-only";
import { and, asc, eq, ne, sql } from "drizzle-orm";
import { db, dbReady, schema as s } from "@/db";

type I18n = { ru: string; uz: string };
export class CatalogError extends Error { constructor(public code: "slug" | "name" | "inUse" | "parent" | "notFound") { super(code); } }

export async function catalogOverview() {
  await dbReady();
  const [cats, brands, collections, kits] = await Promise.all([
    db.select({ id: s.categories.id, slug: s.categories.slug, name: s.categories.name, parentId: s.categories.parentId, sort: s.categories.sort, surfaces: s.categories.surfaces,
      n: sql<number>`(select count(*)::int from products p where p.category_id = "categories"."id")` }).from(s.categories).orderBy(asc(s.categories.sort), asc(s.categories.id)),
    db.select({ id: s.brands.id, name: s.brands.name, country: s.brands.country,
      n: sql<number>`(select count(*)::int from products p where p.brand_id = "brands"."id")` }).from(s.brands).orderBy(asc(s.brands.name)),
    db.select({ id: s.collections.id, slug: s.collections.slug, name: s.collections.name, sort: s.collections.sort,
      n: sql<number>`(select count(*)::int from collection_products cp where cp.collection_id = "collections"."id")` }).from(s.collections).orderBy(asc(s.collections.sort), asc(s.collections.id)),
    db.select({ id: s.kits.id, slug: s.kits.slug, name: s.kits.name, priceUzs: s.kits.priceUzs, oldPriceUzs: s.kits.oldPriceUzs, active: s.kits.active,
      n: sql<number>`(select count(*)::int from kit_items ki where ki.kit_id = "kits"."id")` }).from(s.kits).orderBy(asc(s.kits.id)),
  ]);
  return { cats, brands, collections, kits };
}

async function slugFree(table: typeof s.categories | typeof s.collections, slug: string, id: number | null) {
  const [hit] = await db.select({ id: table.id }).from(table).where(and(eq(table.slug, slug), id ? ne(table.id, id) : undefined)).limit(1);
  if (hit) throw new CatalogError("slug");
}

export async function saveCategory(id: number | null, d: { slug: string; name: I18n; parentId: number | null; sort: number }) {
  await dbReady();
  await slugFree(s.categories, d.slug, id);
  if (d.parentId) {
    if (d.parentId === id) throw new CatalogError("parent");
    const [p] = await db.select({ parentId: s.categories.parentId }).from(s.categories).where(eq(s.categories.id, d.parentId)).limit(1);
    // Дерево в два уровня: родителем может быть только раздел верхнего уровня.
    if (!p || p.parentId) throw new CatalogError("parent");
    if (id) {
      const [child] = await db.select({ id: s.categories.id }).from(s.categories).where(eq(s.categories.parentId, id)).limit(1);
      if (child) throw new CatalogError("parent");
    }
  }
  if (id) {
    const r = await db.update(s.categories).set(d).where(eq(s.categories.id, id)).returning({ id: s.categories.id });
    if (!r.length) throw new CatalogError("notFound");
    return id;
  }
  const [r] = await db.insert(s.categories).values(d).returning({ id: s.categories.id });
  return r.id;
}

export async function deleteCategory(id: number) {
  await dbReady();
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(s.products).where(eq(s.products.categoryId, id));
  const [child] = await db.select({ id: s.categories.id }).from(s.categories).where(eq(s.categories.parentId, id)).limit(1);
  if (n > 0 || child) throw new CatalogError("inUse");
  await db.delete(s.categories).where(eq(s.categories.id, id));
}

export async function saveBrand(id: number | null, d: { name: string; country: string | null }) {
  await dbReady();
  const [hit] = await db.select({ id: s.brands.id }).from(s.brands).where(and(sql`lower(${s.brands.name}) = lower(${d.name})`, id ? ne(s.brands.id, id) : undefined)).limit(1);
  if (hit) throw new CatalogError("name");
  if (id) { await db.update(s.brands).set(d).where(eq(s.brands.id, id)); return id; }
  const [r] = await db.insert(s.brands).values(d).returning({ id: s.brands.id });
  return r.id;
}

export async function deleteBrand(id: number) {
  await dbReady();
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(s.products).where(eq(s.products.brandId, id));
  if (n > 0) throw new CatalogError("inUse");
  await db.delete(s.brands).where(eq(s.brands.id, id));
}

export async function saveCollection(id: number | null, d: { slug: string; name: I18n; sort: number }) {
  await dbReady();
  await slugFree(s.collections, d.slug, id);
  if (id) { await db.update(s.collections).set(d).where(eq(s.collections.id, id)); return id; }
  const [r] = await db.insert(s.collections).values(d).returning({ id: s.collections.id });
  return r.id;
}

export async function deleteCollection(id: number) {
  await dbReady();
  await db.delete(s.collections).where(eq(s.collections.id, id)); // товары из подборки убираются каскадом
}

export async function saveKit(id: number, d: { name: I18n; priceUzs: number; oldPriceUzs: number | null; active: boolean }) {
  await dbReady();
  const r = await db.update(s.kits).set(d).where(eq(s.kits.id, id)).returning({ id: s.kits.id });
  if (!r.length) throw new CatalogError("notFound");
}

// ─── Пользователи ───
export const ROLES = s.roleEnum.enumValues;
export const USERS_PAGE = 40;

export async function listUsers(f: { q?: string; role?: string; blocked?: boolean; page: number }) {
  await dbReady();
  const where = [];
  if (f.q) {
    const like = `%${f.q.replace(/[\\%_]/g, "\\$&")}%`;
    where.push(sql`(${s.user.email} ilike ${like} or ${s.user.name} ilike ${like} or coalesce(${s.user.phone},'') ilike ${like})`);
  }
  if (f.role && (ROLES as readonly string[]).includes(f.role)) where.push(eq(s.user.role, f.role as never));
  if (f.blocked) where.push(eq(s.user.blocked, true));
  const cond = where.length ? and(...where) : undefined;
  const [rows, [{ n }]] = await Promise.all([
    db.select({ id: s.user.id, name: s.user.name, email: s.user.email, phone: s.user.phone, role: s.user.role, blocked: s.user.blocked, createdAt: s.user.createdAt,
      orders: sql<number>`(select count(*)::int from orders o where o.buyer_id = "user"."id")` })
      .from(s.user).where(cond).orderBy(sql`${s.user.createdAt} desc`).limit(USERS_PAGE).offset((f.page - 1) * USERS_PAGE),
    db.select({ n: sql<number>`count(*)::int` }).from(s.user).where(cond),
  ]);
  return { rows, total: n, pages: Math.max(1, Math.ceil(n / USERS_PAGE)) };
}

export class UserError extends Error { constructor(public code: "self" | "admin" | "notFound") { super(code); } }

/** Покупатель ↔ продавец. Права администратора выдаются только в разделе «Администраторы». */
export async function setUserRole(targetId: string, role: "buyer" | "seller", byId: string) {
  await dbReady();
  if (targetId === byId) throw new UserError("self");
  const [u] = await db.select({ role: s.user.role }).from(s.user).where(eq(s.user.id, targetId)).limit(1);
  if (!u) throw new UserError("notFound");
  if (u.role === "admin") throw new UserError("admin");
  await db.update(s.user).set({ role, updatedAt: new Date() }).where(eq(s.user.id, targetId));
  return u.role;
}

/** Блокировка сразу завершает все сессии пользователя. Администратора сначала снимают с роли. */
export async function setUserBlocked(targetId: string, blocked: boolean, byId: string) {
  await dbReady();
  if (targetId === byId) throw new UserError("self");
  const [u] = await db.select({ role: s.user.role }).from(s.user).where(eq(s.user.id, targetId)).limit(1);
  if (!u) throw new UserError("notFound");
  if (u.role === "admin") throw new UserError("admin");
  await db.transaction(async (tx) => {
    await tx.update(s.user).set({ blocked, updatedAt: new Date() }).where(eq(s.user.id, targetId));
    if (blocked) await tx.delete(s.session).where(eq(s.session.userId, targetId));
  });
}

// ─── Визуализатор ───
export async function listTemplates() {
  await dbReady();
  return db.select().from(s.sceneTemplates).orderBy(asc(s.sceneTemplates.kind), asc(s.sceneTemplates.sort), asc(s.sceneTemplates.id));
}

export async function saveTemplate(id: number | null, d: { kind: "room" | "house"; slug: string; name: I18n; sort: number; params: Record<string, unknown> }) {
  await dbReady();
  const [hit] = await db.select({ id: s.sceneTemplates.id }).from(s.sceneTemplates).where(and(eq(s.sceneTemplates.slug, d.slug), id ? ne(s.sceneTemplates.id, id) : undefined)).limit(1);
  if (hit) throw new CatalogError("slug");
  if (id) {
    const [old] = await db.select({ params: s.sceneTemplates.params }).from(s.sceneTemplates).where(eq(s.sceneTemplates.id, id)).limit(1);
    if (!old) throw new CatalogError("notFound");
    // Проёмы и прочие поля, которых нет в форме, сохраняем.
    await db.update(s.sceneTemplates).set({ ...d, params: { ...old.params, ...d.params } }).where(eq(s.sceneTemplates.id, id));
    return id;
  }
  const [r] = await db.insert(s.sceneTemplates).values({ ...d, params: { openings: [], ...d.params } }).returning({ id: s.sceneTemplates.id });
  return r.id;
}

export async function deleteTemplate(id: number) {
  await dbReady();
  await db.delete(s.sceneTemplates).where(eq(s.sceneTemplates.id, id));
}

export async function saveSetting(key: string, value: unknown) {
  await dbReady();
  await db.insert(s.settings).values({ key, value }).onConflictDoUpdate({ target: s.settings.key, set: { value } });
}

export async function readSettingRaw<T>(key: string): Promise<T | null> {
  await dbReady();
  const [row] = await db.select({ value: s.settings.value }).from(s.settings).where(eq(s.settings.key, key)).limit(1);
  return (row?.value as T) ?? null;
}
