import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { tr } from "@/lib/money";
import { sellPrice, sellUnit } from "@/lib/pricing";
import { roomSchema, type Room } from "@/lib/room";
import { getWaste } from "@/server/site";
import type { VisProduct } from "@/components/room/types";

/** Товары для комнаты: активные, с паспортом визуализации и поверхностью пол/стена/потолок. */
export async function roomProducts(locale: "ru" | "uz"): Promise<VisProduct[]> {
  const rows = await db.select({ p: s.products, v: s.productVisual, cat: s.categories, brand: s.brands.name })
    .from(s.products)
    .innerJoin(s.productVisual, eq(s.productVisual.productId, s.products.id))
    .innerJoin(s.categories, eq(s.categories.id, s.products.categoryId))
    .leftJoin(s.brands, eq(s.brands.id, s.products.brandId))
    .where(eq(s.products.status, "active"))
    .orderBy(asc(s.categories.sort), asc(s.products.id));
  const waste = await getWaste();
  return rows
    .filter(({ v }) => v.surfaces.some((x) => x === "floor" || x === "wall" || x === "ceiling"))
    .map(({ p, v, cat, brand }) => ({
      id: p.id, slug: p.slug, name: tr(p.name, locale), brand, cat: cat.slug, catName: tr(cat.name, locale),
      priceUzs: p.priceUzs, unit: p.unit, packSize: p.packSize, sellUnit: sellUnit(p), sellPrice: sellPrice(p), stock: p.stock,
      color: v.colorHex, tileW: v.tileWmm, tileH: v.tileHmm, joint: v.jointMm, gloss: Number(v.gloss), repeat: v.patternRepeatMm,
      // Фасадную краску внутрь не предлагаем.
      surfaces: cat.slug === "paint" && /фасад/i.test(p.name.ru) ? [] : v.surfaces,
      waste: waste[cat.slug],
    }));
}

export async function roomTemplates(locale: "ru" | "uz") {
  const rows = await db.select().from(s.sceneTemplates).where(eq(s.sceneTemplates.kind, "room")).orderBy(asc(s.sceneTemplates.sort));
  return rows.map((r) => {
    const p = r.params as { width: number; length: number; height: number };
    return { slug: r.slug, name: tr(r.name, locale), w: p.width, l: p.length, h: p.height };
  });
}

export async function projectByToken(token: string): Promise<{ room: Room; userId: string | null } | null> {
  if (!/^[A-Za-z0-9_-]{16,32}$/.test(token)) return null;
  const [row] = await db.select().from(s.projects).where(and(eq(s.projects.shareToken, token), eq(s.projects.kind, "room"))).limit(1);
  if (!row) return null;
  const parsed = roomSchema.safeParse(row.scene);
  return parsed.success ? { room: parsed.data, userId: row.userId } : null;
}

export async function listProjects(userId: string) {
  return db.select({ token: s.projects.shareToken, scene: s.projects.scene, updatedAt: s.projects.updatedAt })
    .from(s.projects).where(eq(s.projects.userId, userId)).orderBy(asc(s.projects.id)).limit(50);
}
