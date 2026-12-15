import "server-only";
import { and, asc, desc, eq, ilike, inArray, ne, or, sql, type SQL } from "drizzle-orm";
import { db, dbReady, schema as s } from "@/db";

export const PRODUCT_STATUSES = s.productStatusEnum.enumValues;
export const UNITS = s.unitEnum.enumValues;
export const SURFACES = s.surfaceEnum.enumValues;
export const FLAGS = ["noPhoto", "noStock", "noUz", "hidden"] as const;
export type Flag = (typeof FLAGS)[number];
export const PRODUCTS_PAGE = 40;

const esc = (v: string) => v.replace(/[\\%_]/g, "\\$&");
const hasPhoto = sql`exists (select 1 from product_images pi where pi.product_id = "products"."id")`;

export async function listProductsAdmin(f: { q?: string; cat?: number; status?: string; flag?: Flag; page: number }) {
  await dbReady();
  const where: SQL[] = [];
  if (f.q) {
    const like = `%${esc(f.q)}%`;
    where.push(or(ilike(s.products.sku, like), sql`${s.products.name}->>'ru' ilike ${like}`, sql`${s.products.name}->>'uz' ilike ${like}`)!);
  }
  if (f.cat) where.push(or(eq(s.products.categoryId, f.cat), sql`${s.products.categoryId} in (select id from categories where parent_id = ${f.cat})`)!);
  if (f.status && (PRODUCT_STATUSES as readonly string[]).includes(f.status)) where.push(eq(s.products.status, f.status as never));
  if (f.flag === "noPhoto") where.push(sql`not ${hasPhoto}`);
  if (f.flag === "noStock") where.push(sql`${s.products.stock} <= 0`);
  if (f.flag === "noUz") where.push(sql`coalesce(${s.products.name}->>'uz','') = ''`);
  if (f.flag === "hidden") where.push(ne(s.products.status, "active"));
  const cond = where.length ? and(...where) : undefined;
  const [rows, [{ n }]] = await Promise.all([
    db.select({
      id: s.products.id, sku: s.products.sku, slug: s.products.slug, name: s.products.name, price: s.products.priceUzs,
      unit: s.products.unit, stock: s.products.stock, status: s.products.status, isDemo: s.products.isDemo,
      category: s.categories.name,
      image: sql<string | null>`(select pi.url from product_images pi where pi.product_id = "products"."id" order by pi.sort limit 1)`,
    }).from(s.products).innerJoin(s.categories, eq(s.categories.id, s.products.categoryId))
      .where(cond).orderBy(desc(s.products.updatedAt), desc(s.products.id))
      .limit(PRODUCTS_PAGE).offset((f.page - 1) * PRODUCTS_PAGE),
    db.select({ n: sql<number>`count(*)::int` }).from(s.products).where(cond),
  ]);
  return { rows, total: n, pages: Math.max(1, Math.ceil(n / PRODUCTS_PAGE)) };
}

export async function productFormOptions() {
  await dbReady();
  const [categories, brands, collections] = await Promise.all([
    db.select({ id: s.categories.id, name: s.categories.name, parentId: s.categories.parentId }).from(s.categories).orderBy(asc(s.categories.sort), asc(s.categories.id)),
    db.select({ id: s.brands.id, name: s.brands.name }).from(s.brands).orderBy(asc(s.brands.name)),
    db.select({ id: s.collections.id, name: s.collections.name }).from(s.collections).orderBy(asc(s.collections.sort)),
  ]);
  return { categories, brands, collections };
}

export async function getProductAdmin(id: number) {
  await dbReady();
  const [p] = await db.select().from(s.products).where(eq(s.products.id, id)).limit(1);
  if (!p) return null;
  const [images, [visual], cols] = await Promise.all([
    db.select({ id: s.productImages.id, url: s.productImages.url }).from(s.productImages).where(eq(s.productImages.productId, id)).orderBy(asc(s.productImages.sort), asc(s.productImages.id)),
    db.select().from(s.productVisual).where(eq(s.productVisual.productId, id)).limit(1),
    db.select({ id: s.collectionProducts.collectionId }).from(s.collectionProducts).where(eq(s.collectionProducts.productId, id)),
  ]);
  return { product: p, images, visual: visual ?? null, collectionIds: cols.map((c) => c.id) };
}

export type ProductInput = {
  sku: string; slug: string; categoryId: number; brandId: number | null; status: (typeof PRODUCT_STATUSES)[number];
  name: { ru: string; uz: string }; description: { ru: string; uz: string }; usage: { ru: string; uz: string };
  specs: { ru: [string, string][]; uz: [string, string][] };
  priceUzs: number; unit: (typeof UNITS)[number]; packSize: string | null; packUnit: (typeof UNITS)[number] | null;
  stock: number; ikpuCode: string | null; packageCode: string | null;
  collectionIds: number[]; images: string[];
  visual: null | { surfaces: (typeof SURFACES)[number][]; tileWmm: number | null; tileHmm: number | null; jointMm: number | null; colorHex: string; gloss: string };
};

export class ProductError extends Error { constructor(public code: "sku" | "slug" | "notFound") { super(code); } }

/** Создать или сохранить товар целиком (с фото, подборками и паспортом для визуализатора). */
export async function saveProduct(id: number | null, d: ProductInput) {
  await dbReady();
  return db.transaction(async (tx) => {
    const dupe = await tx.select({ id: s.products.id, sku: s.products.sku, slug: s.products.slug }).from(s.products)
      .where(and(or(eq(s.products.sku, d.sku), eq(s.products.slug, d.slug)), id ? ne(s.products.id, id) : undefined));
    if (dupe.some((x) => x.sku === d.sku)) throw new ProductError("sku");
    if (dupe.length) throw new ProductError("slug");
    const { collectionIds, images, visual, ...row } = d;
    let pid = id;
    let before: Record<string, unknown> | null = null;
    if (id) {
      const [old] = await tx.select().from(s.products).where(eq(s.products.id, id)).limit(1);
      if (!old) throw new ProductError("notFound");
      before = old;
      await tx.update(s.products).set({ ...row, updatedAt: new Date() }).where(eq(s.products.id, id));
    } else {
      const [ins] = await tx.insert(s.products).values(row).returning({ id: s.products.id });
      pid = ins.id;
    }
    await tx.delete(s.productImages).where(eq(s.productImages.productId, pid!));
    if (images.length) await tx.insert(s.productImages).values(images.map((url, i) => ({ productId: pid!, url, sort: i })));
    await tx.delete(s.collectionProducts).where(eq(s.collectionProducts.productId, pid!));
    if (collectionIds.length) await tx.insert(s.collectionProducts).values(collectionIds.map((cid) => ({ collectionId: cid, productId: pid! })));
    if (visual) {
      await tx.insert(s.productVisual).values({ productId: pid!, ...visual })
        .onConflictDoUpdate({ target: s.productVisual.productId, set: visual });
    } else {
      await tx.delete(s.productVisual).where(eq(s.productVisual.productId, pid!));
    }
    return { id: pid!, before };
  });
}

export type BulkOp = { kind: "status"; status: (typeof PRODUCT_STATUSES)[number] } | { kind: "pricePct"; pct: number } | { kind: "stock"; stock: number };

/** Массовые правки выбранных товаров. Цена меняется в процентах и округляется до целых сумов. */
export async function bulkProducts(ids: number[], op: BulkOp) {
  await dbReady();
  const set = op.kind === "status" ? { status: op.status }
    : op.kind === "stock" ? { stock: op.stock }
    : { priceUzs: sql`greatest(1, round(${s.products.priceUzs} * ${1 + op.pct / 100}))::int` };
  const res = await db.update(s.products).set({ ...set, updatedAt: new Date() } as never).where(inArray(s.products.id, ids)).returning({ id: s.products.id });
  return res.length;
}
