"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { audit, changes } from "@/server/staff";
import { actionArea, go, int, str } from "@/server/admin/area";
import { bulkProducts, PRODUCT_STATUSES, ProductError, saveProduct, SURFACES, UNITS, type BulkOp, type ProductInput } from "@/server/admin/products";
import { uploadImage, UploadError } from "@/server/admin/upload";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** Ссылка на картинку: своя (/products/…) или из хранилища Vercel Blob. Никаких чужих сайтов и javascript:. */
const IMG = /^(\/products\/[a-zA-Z0-9/_.-]+|https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\/[a-zA-Z0-9/_.-]+)$/;

/** «Название: значение» по строкам → пары. */
function specs(v: string): [string, string][] {
  return v.split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 60).map((l) => {
    const i = l.indexOf(":");
    return (i > 0 ? [l.slice(0, i).trim(), l.slice(i + 1).trim()] : [l, ""]) as [string, string];
  }).map(([k, v2]) => [k.slice(0, 80), v2.slice(0, 200)]);
}

const decimal = (v: FormDataEntryValue | null) => {
  const t = String(v ?? "").trim().replace(",", ".");
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) && n > 0 && n < 1e6 ? String(Math.round(n * 1000) / 1000) : undefined;
};

export async function saveProductAction(form: FormData) {
  const { user, base } = await actionArea(form, "seller");
  const id = int(form.get("id"), 1);
  const back = id ? `${base}/products/${id}` : `${base}/products/new`;
  const unit = str(form.get("unit"), 10) as ProductInput["unit"];
  const packUnitRaw = str(form.get("packUnit"), 10);
  const status = str(form.get("status"), 10) as ProductInput["status"];
  const packSize = decimal(form.get("packSize"));
  const price = int(form.get("price"), 1);
  const stock = int(form.get("stock"), 0, 10_000_000);
  const categoryId = int(form.get("categoryId"), 1);
  const brandId = str(form.get("brandId")) ? int(form.get("brandId"), 1) : null;
  const sku = str(form.get("sku"), 60);
  const slug = str(form.get("slug"), 120).toLowerCase();
  const name = { ru: str(form.get("name_ru"), 200), uz: str(form.get("name_uz"), 200) };
  const images = str(form.get("images"), 6000).split("\n").map((u) => u.trim()).filter(Boolean);

  const bad = !sku || !SLUG.test(slug) || !categoryId || price == null || stock == null || !name.ru
    || !UNITS.includes(unit) || !PRODUCT_STATUSES.includes(status) || packSize === undefined
    || (packUnitRaw && !UNITS.includes(packUnitRaw as never)) || (brandId === null && str(form.get("brandId")) !== "")
    || images.length > 20 || images.some((u) => !IMG.test(u) || u.length > 500);
  if (bad) return go(back, { err: !SLUG.test(slug) ? "slug" : "invalid" });

  // Новые фото из формы (если подключено хранилище).
  let uploadErr: string | undefined;
  const files = form.getAll("photos").filter((f): f is File => f instanceof File && f.size > 0).slice(0, 10);
  for (const f of files) {
    try { images.push(await uploadImage(f, "products")); }
    catch (e) { uploadErr = e instanceof UploadError ? `upload_${e.code}` : "generic"; }
  }

  const visualOn = form.get("visual") === "on";
  const color = str(form.get("colorHex"), 7);
  const surfaces = form.getAll("surfaces").map(String).filter((x): x is (typeof SURFACES)[number] => (SURFACES as readonly string[]).includes(x));
  if (visualOn && (!/^#[0-9a-fA-F]{6}$/.test(color) || !surfaces.length)) return go(back, { err: "visual" });
  const mm = (k: string) => (str(form.get(k)) ? int(form.get(k), 1, 20000) : null);
  const gloss = Number(str(form.get("gloss")) || "0.2");

  const input: ProductInput = {
    sku, slug, categoryId, brandId, status, name,
    description: { ru: str(form.get("desc_ru"), 5000), uz: str(form.get("desc_uz"), 5000) },
    usage: { ru: str(form.get("usage_ru"), 3000), uz: str(form.get("usage_uz"), 3000) },
    specs: { ru: specs(str(form.get("specs_ru"), 8000)), uz: specs(str(form.get("specs_uz"), 8000)) },
    priceUzs: price, unit, packSize, packUnit: (packUnitRaw || null) as ProductInput["packUnit"], stock,
    ikpuCode: str(form.get("ikpu"), 40) || null, packageCode: str(form.get("packageCode"), 40) || null,
    collectionIds: form.getAll("collections").map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 50),
    images,
    visual: visualOn ? {
      surfaces, tileWmm: mm("tileW"), tileHmm: mm("tileH"), jointMm: str(form.get("joint")) ? int(form.get("joint"), 0, 50) : null,
      colorHex: color.toLowerCase(), gloss: String(Number.isFinite(gloss) ? Math.min(1, Math.max(0, gloss)) : 0.2),
    } : null,
  };

  let res: { id: number; before: Record<string, unknown> | null } | undefined;
  let err: string | undefined;
  try { res = await saveProduct(id, input); }
  catch (e) {
    err = e instanceof ProductError ? e.code : "generic";
    if (!(e instanceof ProductError)) console.error("saveProduct", e);
  }
  if (err || !res) return go(back, { err });
  const rowAfter: Partial<ProductInput> = { ...input };
  delete rowAfter.collectionIds; delete rowAfter.images; delete rowAfter.visual;
  await audit(user.id, id ? "update" : "create", "product", res.id, res.before ? changes(res.before, rowAfter) : { sku, name });
  revalidatePath("/", "layout");
  return go(`${base}/products/${res.id}`, uploadErr ? { err: uploadErr } : { ok: id ? "saved" : "created" });
}

export async function bulkProductsAction(form: FormData) {
  const { user, base } = await actionArea(form, "seller");
  const back = str(form.get("back"), 500);
  const safeBack = back.startsWith(`${base}/products`) ? back : `${base}/products`;
  const ids = form.getAll("ids").map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 500);
  const kind = str(form.get("op"), 20);
  if (!ids.length) return go(safeBack, { err: "none" });
  let op: BulkOp | null = null;
  if (kind === "pricePct") {
    const pct = Number(str(form.get("pct")).replace(",", ".").replace(/[−–]/g, "-").replace(/[%\s]/g, ""));
    if (Number.isFinite(pct) && pct >= -90 && pct <= 500 && pct !== 0) op = { kind, pct };
  } else if (kind === "stock") {
    const n = int(form.get("stockValue"), 0, 10_000_000);
    if (n != null) op = { kind, stock: n };
  } else if (z.enum(PRODUCT_STATUSES).safeParse(kind).success) {
    op = { kind: "status", status: kind as BulkOp extends { status: infer S } ? S : never };
  }
  if (!op) return go(safeBack, { err: "invalid" });
  const n = await bulkProducts(ids, op);
  await audit(user.id, "bulk", "product", null, { ids, op, n });
  revalidatePath("/", "layout");
  return go(safeBack, { ok: "bulk" });
}
