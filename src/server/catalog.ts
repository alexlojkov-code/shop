import "server-only";
import { and, asc, desc, eq, gte, ilike, inArray, lte, or, sql, type SQL } from "drizzle-orm";
import { db, schema as s } from "@/db";

export type Locale = "ru" | "uz";
export const PAGE_SIZE = 24;
export const SORTS = ["popular", "price_asc", "price_desc", "new"] as const;
export type Sort = (typeof SORTS)[number];

export type CatalogQuery = {
  cat?: string; col?: string; brands: number[]; min?: number; max?: number; q?: string;
  inStock: boolean; sort: Sort; page: number;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const intOrUndef = (v: string | undefined) => {
  if (!v) return undefined;
  const n = Number(v.replace(/\s/g, ""));
  return Number.isFinite(n) && n >= 0 && n <= 1e10 ? Math.floor(n) : undefined;
};

/** Разбор адресной строки каталога: всё лишнее и кривое отбрасываем. */
export function parseCatalogQuery(sp: Record<string, string | string[] | undefined>): CatalogQuery {
  const cat = one(sp.cat);
  const col = one(sp.col);
  const q = one(sp.q)?.trim().slice(0, 80);
  const brandsRaw = ([] as string[]).concat(sp.brand ?? []);
  const sort = one(sp.sort) as Sort;
  return {
    cat: cat && /^[a-z0-9-]{1,40}$/.test(cat) ? cat : undefined,
    col: col && /^[a-z0-9-]{1,60}$/.test(col) ? col : undefined,
    brands: brandsRaw.map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 30),
    min: intOrUndef(one(sp.min)),
    max: intOrUndef(one(sp.max)),
    q: q || undefined,
    inStock: one(sp.stock) === "1",
    sort: SORTS.includes(sort) ? sort : "popular",
    page: Math.min(Math.max(intOrUndef(one(sp.page)) ?? 1, 1), 500),
  };
}

/** Раздел включает свои подкатегории. */
const inCategory = (slug: string) => or(
  eq(s.categories.slug, slug),
  sql`${s.categories.parentId} = (select c2.id from categories c2 where c2.slug = ${slug})`,
)!;

/** Первое фото товара (или null — тогда карточка рисует образец). */
const firstImage = sql<string | null>`(select pi.url from product_images pi where pi.product_id = ${s.products.id} order by pi.sort limit 1)`;

const likeEscape = (v: string) => v.replace(/[\\%_]/g, (m) => `\\${m}`);

/** Публичная выборка товаров: только активные. */
export async function listProducts(query: CatalogQuery) {
  const where: SQL[] = [eq(s.products.status, "active")];
  if (query.cat) where.push(inCategory(query.cat));
  if (query.col) where.push(sql`exists (select 1 from collection_products cp join collections c3 on c3.id = cp.collection_id where cp.product_id = ${s.products.id} and c3.slug = ${query.col})`);
  if (query.brands.length) where.push(inArray(s.products.brandId, query.brands));
  if (query.min != null) where.push(gte(s.products.priceUzs, query.min));
  if (query.max != null) where.push(lte(s.products.priceUzs, query.max));
  if (query.inStock) where.push(sql`${s.products.stock} > 0`);
  if (query.q) {
    const pat = `%${likeEscape(query.q)}%`;
    where.push(or(
      ilike(sql`${s.products.name}->>'ru'`, pat),
      ilike(sql`${s.products.name}->>'uz'`, pat),
      ilike(s.products.sku, pat),
      ilike(s.brands.name, pat),
    )!);
  }
  const cond = and(...where);
  const order = {
    popular: [asc(s.categories.sort), asc(s.products.id)],
    price_asc: [asc(s.products.priceUzs), asc(s.products.id)],
    price_desc: [desc(s.products.priceUzs), asc(s.products.id)],
    new: [desc(s.products.createdAt), desc(s.products.id)],
  }[query.sort];

  const base = () => db.select({
    id: s.products.id, slug: s.products.slug, name: s.products.name, priceUzs: s.products.priceUzs,
    unit: s.products.unit, packSize: s.products.packSize, stock: s.products.stock,
    brand: s.brands.name, cat: s.categories.slug, color: s.productVisual.colorHex,
    tileW: s.productVisual.tileWmm, tileH: s.productVisual.tileHmm, joint: s.productVisual.jointMm,
    image: firstImage,
  })
    .from(s.products)
    .innerJoin(s.categories, eq(s.categories.id, s.products.categoryId))
    .leftJoin(s.brands, eq(s.brands.id, s.products.brandId))
    .leftJoin(s.productVisual, eq(s.productVisual.productId, s.products.id));

  const [items, [{ total }]] = await Promise.all([
    base().where(cond).orderBy(...order).limit(PAGE_SIZE).offset((query.page - 1) * PAGE_SIZE),
    db.select({ total: sql<number>`count(*)::int` })
      .from(s.products)
      .innerJoin(s.categories, eq(s.categories.id, s.products.categoryId))
      .leftJoin(s.brands, eq(s.brands.id, s.products.brandId))
      .where(cond),
  ]);
  return { items, total, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

/** Все категории; у раздела count включает товары подкатегорий. */
export async function listCategories() {
  const rows = await db.select({
    id: s.categories.id, slug: s.categories.slug, name: s.categories.name, parentId: s.categories.parentId,
    count: sql<number>`count(${s.products.id}) filter (where ${s.products.status} = 'active')::int`,
  })
    .from(s.categories)
    .leftJoin(s.products, eq(s.products.categoryId, s.categories.id))
    .groupBy(s.categories.id)
    .orderBy(asc(s.categories.sort));
  return rows.map((c) => ({
    ...c, count: c.count + rows.filter((x) => x.parentId === c.id).reduce((a, x) => a + x.count, 0),
  }));
}

export async function categoryById(id: number) {
  const [row] = await db.select({ slug: s.categories.slug, name: s.categories.name }).from(s.categories).where(eq(s.categories.id, id));
  return row ?? null;
}

export async function productImages(productId: number) {
  return db.select({ url: s.productImages.url }).from(s.productImages)
    .where(eq(s.productImages.productId, productId)).orderBy(asc(s.productImages.sort));
}

/** Бренды, у которых есть активные товары (в выбранной категории, если задана). */
export async function listBrands(catSlug?: string) {
  const where: SQL[] = [eq(s.products.status, "active")];
  if (catSlug) where.push(inCategory(catSlug));
  return db.selectDistinct({ id: s.brands.id, name: s.brands.name })
    .from(s.brands)
    .innerJoin(s.products, eq(s.products.brandId, s.brands.id))
    .innerJoin(s.categories, eq(s.categories.id, s.products.categoryId))
    .where(and(...where))
    .orderBy(asc(s.brands.name));
}

export async function getProduct(slug: string) {
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) return null;
  const [row] = await db.select({
    p: s.products, brand: s.brands.name, brandCountry: s.brands.country,
    cat: { slug: s.categories.slug, name: s.categories.name, parentId: s.categories.parentId }, visual: s.productVisual,
  })
    .from(s.products)
    .innerJoin(s.categories, eq(s.categories.id, s.products.categoryId))
    .leftJoin(s.brands, eq(s.brands.id, s.products.brandId))
    .leftJoin(s.productVisual, eq(s.productVisual.productId, s.products.id))
    .where(and(eq(s.products.slug, slug), eq(s.products.status, "active")));
  return row ?? null;
}

export async function similarProducts(productId: number, categoryId: number) {
  return db.select({
    id: s.products.id, slug: s.products.slug, name: s.products.name, priceUzs: s.products.priceUzs,
    unit: s.products.unit, packSize: s.products.packSize, stock: s.products.stock,
    brand: s.brands.name, cat: s.categories.slug, color: s.productVisual.colorHex,
    tileW: s.productVisual.tileWmm, tileH: s.productVisual.tileHmm, joint: s.productVisual.jointMm,
    image: firstImage,
  })
    .from(s.products)
    .innerJoin(s.categories, eq(s.categories.id, s.products.categoryId))
    .leftJoin(s.brands, eq(s.brands.id, s.products.brandId))
    .leftJoin(s.productVisual, eq(s.productVisual.productId, s.products.id))
    .where(and(eq(s.products.categoryId, categoryId), eq(s.products.status, "active"), sql`${s.products.id} <> ${productId}`))
    .orderBy(asc(s.products.id))
    .limit(4);
}

export type ProductCardData = Awaited<ReturnType<typeof similarProducts>>[number];

/** Подборки по задачам с числом активных товаров. */
export async function listCollections() {
  return db.select({
    slug: s.collections.slug, name: s.collections.name,
    count: sql<number>`count(${s.products.id}) filter (where ${s.products.status} = 'active')::int`,
    image: sql<string | null>`(select pi.url from collection_products cp2 join product_images pi on pi.product_id = cp2.product_id
      where cp2.collection_id = "collections"."id" order by cp2.sort, pi.sort limit 1)`,
  })
    .from(s.collections)
    .leftJoin(s.collectionProducts, eq(s.collectionProducts.collectionId, s.collections.id))
    .leftJoin(s.products, eq(s.products.id, s.collectionProducts.productId))
    .groupBy(s.collections.id)
    .orderBy(asc(s.collections.sort));
}
