import { eq, inArray, sql } from "drizzle-orm";
import type { PgliteDatabase } from "drizzle-orm/pglite";
import catalog from "../../data/velanto/catalog.json";
import * as s from "./schema";

type AnyDb = PgliteDatabase<typeof s>;
type Unit = (typeof s.unitEnum.enumValues)[number];
type Row = (typeof catalog.products)[number];

/** Артикулы, по которым видно, что каталог Velanto уже в базе. */
export const VELANTO_SKUS = catalog.products.map((p) => p.sku);

/**
 * Каталог velanto.uz (снимок API, data/velanto/catalog.json): разделы с подкатегориями, бренды, товары, фото.
 * Повторный запуск обновляет товары по артикулу и не трогает остаток.
 */
export async function importVelanto(db: AnyDb) {
  await db.transaction(async (tx) => {
    const parents = catalog.categories.filter((c) => !c.parent);
    const children = catalog.categories.filter((c) => c.parent);
    const catId = new Map<string, number>();
    for (const group of [parents, children]) {
      for (const c of group) {
        const values = {
          slug: c.slug, name: { ru: c.ru, uz: c.uz }, sort: c.sort,
          parentId: c.parent ? catId.get(c.parent)! : null,
        };
        const [row] = await tx.insert(s.categories).values(values)
          .onConflictDoUpdate({ target: s.categories.slug, set: { name: values.name, sort: values.sort, parentId: values.parentId } })
          .returning({ id: s.categories.id });
        catId.set(c.slug, row.id);
      }
    }

    await tx.insert(s.brands).values(catalog.brands.map(([name, country]) => ({ name, country }))).onConflictDoNothing();
    const brandRows = await tx.select().from(s.brands).where(inArray(s.brands.name, catalog.brands.map(([n]) => n)));
    const brandId = new Map(brandRows.map((b) => [b.name, b.id]));

    const productId = new Map<string, number>();
    for (const p of catalog.products as Row[]) {
      const values = {
        sku: p.sku, slug: p.slug, categoryId: catId.get(p.cat)!, brandId: brandId.get(p.brand) ?? null,
        name: p.name, description: p.description, usage: p.usage,
        specs: p.specs as { ru: [string, string][]; uz: [string, string][] },
        priceUzs: p.price, unit: p.unit as Unit,
        packSize: p.packSize != null ? String(p.packSize) : null, packUnit: (p.packUnit ?? null) as Unit | null,
        isDemo: false, status: "active" as const,
      };
      const [row] = await tx.insert(s.products).values({ ...values, stock: 500 })
        .onConflictDoUpdate({ target: s.products.sku, set: { ...values, updatedAt: new Date() } })
        .returning({ id: s.products.id });
      productId.set(p.sku, row.id);
      await tx.delete(s.productImages).where(eq(s.productImages.productId, row.id));
      if (p.images.length) {
        await tx.insert(s.productImages).values(p.images.map((url, i) => ({ productId: row.id, url, sort: i })));
      }
    }

    for (const c of catalog.collections) {
      const [row] = await tx.insert(s.collections).values({ slug: c.slug, name: { ru: c.ru, uz: c.uz }, sort: c.sort })
        .onConflictDoUpdate({ target: s.collections.slug, set: { name: { ru: c.ru, uz: c.uz }, sort: c.sort } })
        .returning({ id: s.collections.id });
      await tx.delete(s.collectionProducts).where(eq(s.collectionProducts.collectionId, row.id));
      const ids = [...new Set(c.skus.map((x) => productId.get(x)).filter((x): x is number => !!x))];
      if (ids.length) {
        await tx.insert(s.collectionProducts).values(ids.map((id, i) => ({ collectionId: row.id, productId: id, sort: i })));
      }
    }

    for (const k of catalog.kits) {
      const values = { slug: k.slug, name: k.name, description: k.description, priceUzs: k.price, oldPriceUzs: k.oldPrice || null, images: k.images };
      const [row] = await tx.insert(s.kits).values(values)
        .onConflictDoUpdate({ target: s.kits.slug, set: values })
        .returning({ id: s.kits.id });
      await tx.delete(s.kitItems).where(eq(s.kitItems.kitId, row.id));
      await tx.insert(s.kitItems).values(k.items.map((it) => ({ kitId: row.id, productId: productId.get(it.sku)!, qty: it.qty })));
    }
  });
}

/** Для уже существующей базы: импортировать, если товаров Velanto ещё нет. */
export async function ensureVelanto(db: AnyDb) {
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(s.products)
    .where(inArray(s.products.sku, VELANTO_SKUS));
  const [{ k }] = await db.select({ k: sql<number>`count(*)::int` }).from(s.kits);
  if (n < VELANTO_SKUS.length || k < catalog.kits.length) await importVelanto(db);
}
