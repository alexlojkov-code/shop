import "server-only";
import { eq, inArray, sql } from "drizzle-orm";
import { db, dbReady, schema as s } from "@/db";

/** Поля, которые можно загрузить из файла. Ключ товара — артикул. */
export const IMPORT_FIELDS = ["sku", "name_ru", "name_uz", "price", "stock", "status", "category", "brand", "unit", "packSize", "desc_ru", "desc_uz", "ikpu"] as const;
export type ImportField = (typeof IMPORT_FIELDS)[number];
export type Mapping = Partial<Record<ImportField, string>>;
export const MAX_ROWS = 5000;

/** Подсказки: как колонка может называться в файле. */
const SYNONYMS: Record<ImportField, string[]> = {
  sku: ["sku", "артикул", "артикул товара", "код", "code", "artikul"],
  name_ru: ["name_ru", "название", "наименование", "name", "название ru", "nomi ru"],
  name_uz: ["name_uz", "название uz", "nomi", "nomi uz", "наименование uz"],
  price: ["price", "цена", "цена, сум", "стоимость", "narx", "price_uzs"],
  stock: ["stock", "остаток", "количество", "кол-во", "наличие", "qoldiq", "qty"],
  status: ["status", "статус", "holat"],
  category: ["category", "категория", "раздел", "toifa", "category_slug"],
  brand: ["brand", "бренд", "производитель", "brend"],
  unit: ["unit", "единица", "ед.", "ед. изм.", "birlik"],
  packSize: ["packsize", "pack_size", "в упаковке", "фасовка", "qadoqda"],
  desc_ru: ["desc_ru", "описание", "description"],
  desc_uz: ["desc_uz", "описание uz", "tavsif"],
  ikpu: ["ikpu", "икпу", "ikpu_code"],
};

export function suggestMapping(headers: string[]): Mapping {
  const m: Mapping = {};
  const norm = (h: string) => h.trim().toLowerCase().replace(/\s+/g, " ");
  for (const f of IMPORT_FIELDS) {
    const hit = headers.find((h) => SYNONYMS[f].includes(norm(h)));
    if (hit) m[f] = hit;
  }
  return m;
}

/** CSV с разделителем «;», «,» или табуляцией и кавычками по правилам Excel. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, "");
  const first = src.split(/\r?\n/, 1)[0] ?? "";
  const delim = [";", "\t", ","].map((d) => [d, first.split(d).length] as const).sort((a, b) => b[1] - a[1])[0][0];
  const rows: string[][] = [];
  let row: string[] = [], cell = "", q = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (q) {
      if (c === '"' && src[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"' && cell === "") q = true;
    else if (c === delim) { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += c;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim() !== ""));
}

/** Таблица → заголовки + строки-объекты. */
export function toObjects(table: unknown[][]): { headers: string[]; rows: Record<string, string>[] } {
  const [head = [], ...body] = table;
  const headers = head.map((h, i) => String(h ?? "").trim() || `#${i + 1}`);
  const rows = body.slice(0, MAX_ROWS).map((r) => Object.fromEntries(headers.map((h, i) => [h, r[i] == null ? "" : String(r[i]).trim()])));
  return { headers, rows };
}

type Row = Record<string, string>;
export type ImportReport = { total: number; update: number; create: number; skip: number; errors: { row: number; sku: string; reason: string }[] };

const num = (v: string | undefined) => {
  if (v == null || v.trim() === "") return undefined;
  const n = Number(v.replace(/[\s ]/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : NaN;
};
const UNITS = s.unitEnum.enumValues as readonly string[];
const STATUSES = s.productStatusEnum.enumValues as readonly string[];
const UNIT_ALIASES: Record<string, string> = { "шт": "pcs", "шт.": "pcs", "м2": "m2", "м²": "m2", "м": "m", "уп": "pack", "уп.": "pack", "рулон": "roll", "лист": "sheet", "л": "l", "кг": "kg", "dona": "pcs" };
const STATUS_ALIASES: Record<string, string> = { "в продаже": "active", "скрыт": "hidden", "черновик": "draft", "sotuvda": "active", "yashirin": "hidden" };
const slugify = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 100) || "item";

/**
 * Проверить (apply=false) или загрузить (apply=true). Существующие товары ищем по артикулу
 * и меняем только заполненные колонки; новые создаём, если разрешено и есть название, цена и категория.
 */
export async function runImport(rows: Row[], map: Mapping, opts: { apply: boolean; create: boolean }): Promise<ImportReport> {
  await dbReady();
  const get = (r: Row, f: ImportField) => (map[f] ? r[map[f]!] ?? "" : "");
  const report: ImportReport = { total: rows.length, update: 0, create: 0, skip: 0, errors: [] };
  if (!map.sku) { report.errors.push({ row: 0, sku: "", reason: "noSku" }); return report; }

  const skus = [...new Set(rows.map((r) => get(r, "sku")).filter(Boolean))];
  const [existing, cats, brands] = await Promise.all([
    skus.length ? db.select({ id: s.products.id, sku: s.products.sku, name: s.products.name, description: s.products.description }).from(s.products).where(inArray(s.products.sku, skus)) : Promise.resolve([]),
    db.select({ id: s.categories.id, slug: s.categories.slug, name: s.categories.name }).from(s.categories),
    db.select({ id: s.brands.id, name: s.brands.name }).from(s.brands),
  ]);
  const bySku = new Map(existing.map((p) => [p.sku, p]));
  const catOf = (v: string) => {
    const k = v.trim().toLowerCase();
    return cats.find((c) => c.slug === k || c.name.ru.toLowerCase() === k || c.name.uz.toLowerCase() === k)?.id;
  };
  const brandId = new Map(brands.map((b) => [b.name.toLowerCase(), b.id]));
  const seen = new Set<string>();

  type Plan = { kind: "update"; id: number; set: Record<string, unknown> } | { kind: "create"; values: typeof s.products.$inferInsert };
  const plans: Plan[] = [];
  const newBrands = new Set<string>();

  rows.forEach((r, i) => {
    const line = i + 2; // первая строка — заголовки
    const sku = get(r, "sku").slice(0, 60);
    const err = (reason: string) => report.errors.push({ row: line, sku, reason });
    if (!sku) { report.skip++; return; }
    if (seen.has(sku)) return err("dupe");
    seen.add(sku);
    const price = num(get(r, "price")), stock = num(get(r, "stock")), pack = num(get(r, "packSize"));
    if (price !== undefined && (Number.isNaN(price) || price < 1 || price > 2e9)) return err("price");
    if (stock !== undefined && (Number.isNaN(stock) || stock < 0 || stock > 1e7)) return err("stock");
    if (pack !== undefined && (Number.isNaN(pack) || pack <= 0 || pack > 1e6)) return err("packSize");
    const unitRaw = get(r, "unit").toLowerCase();
    const unit = unitRaw ? (UNIT_ALIASES[unitRaw] ?? unitRaw) : "";
    if (unit && !UNITS.includes(unit)) return err("unit");
    const stRaw = get(r, "status").toLowerCase();
    const status = stRaw ? (STATUS_ALIASES[stRaw] ?? stRaw) : "";
    if (status && !STATUSES.includes(status)) return err("status");
    const catRaw = get(r, "category");
    const categoryId = catRaw ? catOf(catRaw) : undefined;
    if (catRaw && !categoryId) return err("category");
    const brand = get(r, "brand").slice(0, 80);
    if (brand && !brandId.has(brand.toLowerCase())) newBrands.add(brand);

    const set: Record<string, unknown> = {};
    if (price !== undefined) set.priceUzs = Math.round(price);
    if (stock !== undefined) set.stock = Math.floor(stock);
    if (pack !== undefined) set.packSize = String(pack);
    if (unit) set.unit = unit;
    if (status) set.status = status;
    if (categoryId) set.categoryId = categoryId;
    if (get(r, "ikpu")) set.ikpuCode = get(r, "ikpu").slice(0, 40);
    if (brand) set.brandName = brand;
    const nameRu = get(r, "name_ru").slice(0, 200), nameUz = get(r, "name_uz").slice(0, 200);
    const descRu = get(r, "desc_ru").slice(0, 5000), descUz = get(r, "desc_uz").slice(0, 5000);

    const old = bySku.get(sku);
    if (old) {
      if (nameRu || nameUz) set.name = { ru: nameRu || old.name.ru, uz: nameUz || old.name.uz };
      if (descRu || descUz) set.description = { ru: descRu || old.description.ru, uz: descUz || old.description.uz };
      if (!Object.keys(set).length) { report.skip++; return; }
      plans.push({ kind: "update", id: old.id, set });
      report.update++;
    } else {
      if (!opts.create) { report.skip++; return; }
      if (!nameRu || price === undefined || !categoryId) return err("newIncomplete");
      plans.push({ kind: "create", values: {
        sku, slug: slugify(sku), categoryId, name: { ru: nameRu, uz: nameUz }, description: { ru: descRu, uz: descUz },
        priceUzs: Math.round(price), unit: (unit || "pcs") as never, packSize: pack !== undefined ? String(pack) : null,
        stock: stock !== undefined ? Math.floor(stock) : 0, status: (status || "draft") as never, ikpuCode: get(r, "ikpu") || null,
        ...(brand ? { brandName: brand } : {}),
      } as never });
      report.create++;
    }
  });

  if (!opts.apply || report.errors.length) return report;

  await db.transaction(async (tx) => {
    if (newBrands.size) {
      const ins = await tx.insert(s.brands).values([...newBrands].map((name) => ({ name }))).onConflictDoNothing().returning({ id: s.brands.id, name: s.brands.name });
      ins.forEach((b) => brandId.set(b.name.toLowerCase(), b.id));
    }
    const withBrand = (o: Record<string, unknown>) => {
      const { brandName, ...rest } = o as { brandName?: string };
      return brandName ? { ...rest, brandId: brandId.get(brandName.toLowerCase()) ?? null } : rest;
    };
    const taken = new Set((await tx.select({ slug: s.products.slug }).from(s.products)).map((x) => x.slug));
    for (const p of plans) {
      if (p.kind === "update") {
        await tx.update(s.products).set({ ...withBrand(p.set), updatedAt: new Date() } as never).where(eq(s.products.id, p.id));
      } else {
        let slug = p.values.slug, k = 2;
        while (taken.has(slug)) slug = `${p.values.slug}-${k++}`;
        taken.add(slug);
        await tx.insert(s.products).values({ ...withBrand(p.values as Record<string, unknown>), slug } as never);
      }
    }
  });
  return report;
}

export async function logImport(userId: string, fileName: string, report: ImportReport, applied: boolean) {
  await db.insert(s.imports).values({ userId, fileName: fileName.slice(0, 200), status: applied ? "done" : "failed", stats: { total: report.total, update: report.update, create: report.create, skip: report.skip }, errors: report.errors.slice(0, 200) });
}

export async function recentImports() {
  await dbReady();
  return db.select({ id: s.imports.id, fileName: s.imports.fileName, status: s.imports.status, stats: s.imports.stats, createdAt: s.imports.createdAt, who: s.user.name })
    .from(s.imports).leftJoin(s.user, eq(s.user.id, s.imports.userId)).orderBy(sql`${s.imports.id} desc`).limit(10);
}
