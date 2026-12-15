"use server";
import { revalidatePath, updateTag } from "next/cache";
import { eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { audit, adminPath, requireStaff } from "@/server/staff";
import { go, int, str } from "@/server/admin/area";
import {
  CatalogError, deleteBrand, deleteCategory, deleteCollection, deleteTemplate, readSettingRaw, saveBrand, saveCategory, saveCollection,
  saveKit, saveSetting, saveTemplate, setUserBlocked, setUserRole, UserError,
} from "@/server/admin/catalog";
import { MODES, PaymentError, PROVIDERS, setPaymentMethod } from "@/server/admin/payments";
import { WASTE } from "@/lib/calc";
import { parse, TYPE, type MessageFormatElement } from "@formatjs/icu-messageformat-parser";
import ru from "../../../../messages/ru.json";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const base = () => `/${adminPath()}`;
const pair = (form: FormData, key: string, max = 200) => ({ ru: str(form.get(`${key}_ru`), max), uz: str(form.get(`${key}_uz`), max) });
const errCode = (e: unknown) => {
  if (e instanceof CatalogError || e instanceof UserError || e instanceof PaymentError) return e.code;
  console.error("admin action", e);
  return "generic";
};
/** Сначала действие, потом redirect — redirect нельзя ловить в try/catch. */
async function run(back: string, okCode: string, fn: () => Promise<void>) {
  let err: string | undefined;
  try { await fn(); } catch (e) { err = errCode(e); }
  return go(back, err ? { err } : { ok: okCode });
}

// ─── Каталог ───
export async function saveCategoryAction(form: FormData) {
  const me = await requireStaff("admin");
  const back = `${base()}/catalog`;
  const id = int(form.get("id"), 1);
  const slug = str(form.get("slug"), 60).toLowerCase();
  const name = pair(form, "name", 100);
  const parentId = str(form.get("parentId")) ? int(form.get("parentId"), 1) : null;
  const sort = int(form.get("sort"), -1000, 1000) ?? 0;
  if (!SLUG.test(slug)) return go(back, { err: "slug" });
  if (!name.ru) return go(back, { err: "invalid" });
  return run(back, id ? "saved" : "created", async () => {
    const cid = await saveCategory(id, { slug, name, parentId, sort });
    await audit(me.id, id ? "update" : "create", "category", cid, { slug, name, parentId, sort });
    revalidatePath("/", "layout");
  });
}

export async function deleteCategoryAction(form: FormData) {
  const me = await requireStaff("admin");
  const id = int(form.get("id"), 1);
  if (!id) return go(`${base()}/catalog`, { err: "invalid" });
  return run(`${base()}/catalog`, "deleted", async () => {
    await deleteCategory(id);
    await audit(me.id, "delete", "category", id);
    revalidatePath("/", "layout");
  });
}

export async function saveBrandAction(form: FormData) {
  const me = await requireStaff("admin");
  const back = `${base()}/catalog#brands`;
  const id = int(form.get("id"), 1);
  const name = str(form.get("name"), 80);
  const country = str(form.get("country"), 60) || null;
  if (!name) return go(back, { err: "invalid" });
  return run(back, id ? "saved" : "created", async () => {
    const bid = await saveBrand(id, { name, country });
    await audit(me.id, id ? "update" : "create", "brand", bid, { name, country });
    revalidatePath("/", "layout");
  });
}

export async function deleteBrandAction(form: FormData) {
  const me = await requireStaff("admin");
  const id = int(form.get("id"), 1);
  if (!id) return go(`${base()}/catalog#brands`, { err: "invalid" });
  return run(`${base()}/catalog#brands`, "deleted", async () => {
    await deleteBrand(id);
    await audit(me.id, "delete", "brand", id);
  });
}

export async function saveCollectionAction(form: FormData) {
  const me = await requireStaff("admin");
  const back = `${base()}/catalog#collections`;
  const id = int(form.get("id"), 1);
  const slug = str(form.get("slug"), 60).toLowerCase();
  const name = pair(form, "name", 100);
  const sort = int(form.get("sort"), -1000, 1000) ?? 0;
  if (!SLUG.test(slug)) return go(back, { err: "slug" });
  if (!name.ru) return go(back, { err: "invalid" });
  return run(back, id ? "saved" : "created", async () => {
    const cid = await saveCollection(id, { slug, name, sort });
    await audit(me.id, id ? "update" : "create", "collection", cid, { slug, name, sort });
    revalidatePath("/", "layout");
  });
}

export async function deleteCollectionAction(form: FormData) {
  const me = await requireStaff("admin");
  const id = int(form.get("id"), 1);
  if (!id) return go(`${base()}/catalog#collections`, { err: "invalid" });
  return run(`${base()}/catalog#collections`, "deleted", async () => {
    await deleteCollection(id);
    await audit(me.id, "delete", "collection", id);
    revalidatePath("/", "layout");
  });
}

export async function saveKitAction(form: FormData) {
  const me = await requireStaff("admin");
  const back = `${base()}/catalog#kits`;
  const id = int(form.get("id"), 1);
  const name = pair(form, "name", 150);
  const priceUzs = int(form.get("price"), 0);
  const oldPriceUzs = str(form.get("oldPrice")) ? int(form.get("oldPrice"), 1) : null;
  const active = form.get("active") === "on";
  if (!id || !name.ru || priceUzs == null || (str(form.get("oldPrice")) && oldPriceUzs == null)) return go(back, { err: "invalid" });
  return run(back, "saved", async () => {
    await saveKit(id, { name, priceUzs, oldPriceUzs, active });
    await audit(me.id, "update", "kit", id, { name, priceUzs, oldPriceUzs, active });
    revalidatePath("/", "layout");
  });
}

// ─── Пользователи ───
export async function userAction(form: FormData) {
  const me = await requireStaff("admin");
  const back = str(form.get("back"), 500);
  const safeBack = back.startsWith(`${base()}/users`) ? back : `${base()}/users`;
  const id = str(form.get("id"), 100);
  const op = str(form.get("op"), 20);
  if (!id) return go(safeBack, { err: "invalid" });
  let err: string | undefined;
  let ok = "saved";
  try {
    if (op === "buyer" || op === "seller") {
      const from = await setUserRole(id, op, me.id);
      await audit(me.id, "role", "user", id, { from, to: op });
      ok = "role";
    } else if (op === "block" || op === "unblock") {
      await setUserBlocked(id, op === "block", me.id);
      await audit(me.id, op, "user", id);
      ok = op === "block" ? "blocked" : "unblocked";
    } else err = "invalid";
  } catch (e) { err = errCode(e); }
  return go(safeBack, err ? { err } : { ok });
}

// ─── Визуализатор ───
export async function saveTemplateAction(form: FormData) {
  const me = await requireStaff("admin");
  const back = `${base()}/visualizer`;
  const id = int(form.get("id"), 1);
  const kind = form.get("kind") === "house" ? "house" as const : "room" as const;
  const slug = str(form.get("slug"), 60).toLowerCase();
  const name = pair(form, "name", 80);
  const sort = int(form.get("sort"), -1000, 1000) ?? 0;
  const m = (k: string, min: number, max: number) => {
    const n = Number(str(form.get(k)).replace(",", "."));
    return Number.isFinite(n) && n >= min && n <= max ? Math.round(n * 100) / 100 : null;
  };
  if (!SLUG.test(slug)) return go(back, { err: "slug" });
  const width = m("width", 1, 40), length = m("length", 1, 40);
  if (!name.ru || width == null || length == null) return go(back, { err: "invalid" });
  let params: Record<string, unknown>;
  if (kind === "room") {
    const height = m("height", 2, 6);
    if (height == null) return go(back, { err: "invalid" });
    params = { width, length, height };
  } else {
    const floors = int(form.get("floors"), 1, 4), floorHeight = m("floorHeight", 2.4, 5);
    const roofType = str(form.get("roofType"), 10);
    const pitchDeg = int(form.get("pitchDeg"), 0, 60);
    if (floors == null || floorHeight == null || pitchDeg == null || !["gable", "hip", "flat", "shed"].includes(roofType)) return go(back, { err: "invalid" });
    params = { width, length, floors, floorHeight, roof: { type: roofType, pitchDeg: roofType === "flat" ? 0 : pitchDeg, overhang: m("overhang", 0, 2) ?? 0.5 } };
  }
  return run(back, id ? "saved" : "created", async () => {
    const tid = await saveTemplate(id, { kind, slug, name, sort, params });
    await audit(me.id, id ? "update" : "create", "template", tid, { kind, slug, name, params });
    revalidatePath("/", "layout");
  });
}

export async function deleteTemplateAction(form: FormData) {
  const me = await requireStaff("admin");
  const id = int(form.get("id"), 1);
  if (!id) return go(`${base()}/visualizer`, { err: "invalid" });
  return run(`${base()}/visualizer`, "deleted", async () => {
    await deleteTemplate(id);
    await audit(me.id, "delete", "template", id);
    revalidatePath("/", "layout");
  });
}

export async function saveWasteAction(form: FormData) {
  const me = await requireStaff("admin");
  const back = `${base()}/visualizer#waste`;
  const out: Record<string, number> = {};
  for (const cat of Object.keys(WASTE)) {
    const raw = str(form.get(`w_${cat}`)).replace(",", ".");
    if (raw === "") continue;
    const pct = Number(raw);
    if (!Number.isFinite(pct) || pct < 0 || pct > 50) return go(back, { err: "invalid" });
    if (Math.abs(pct / 100 - WASTE[cat]) > 1e-9) out[cat] = Math.round(pct * 10) / 1000;
  }
  return run(back, "saved", async () => {
    const before = await readSettingRaw("calc.waste");
    await saveSetting("calc.waste", out);
    await audit(me.id, "update", "settings", "calc.waste", { from: before, to: out });
    updateTag("settings");
  });
}

// ─── Контент ───
export async function savePageAction(form: FormData) {
  const me = await requireStaff("admin");
  const id = int(form.get("id"), 1);
  const slug = str(form.get("slug"), 60).toLowerCase();
  const title = pair(form, "title", 150);
  const rawBody = pair(form, "body", 20000);
  // Браузер присылает переносы строк как \r\n — приводим к \n.
  const body = { ru: rawBody.ru.replace(/\r\n?/g, "\n"), uz: rawBody.uz.replace(/\r\n?/g, "\n") };
  const published = form.get("published") === "on";
  const back = id ? `${base()}/content/pages/${id}` : `${base()}/content/pages/new`;
  if (!SLUG.test(slug)) return go(back, { err: "slug" });
  if (!title.ru) return go(back, { err: "invalid" });
  let err: string | undefined;
  let pid = id;
  try {
    const [dupe] = await db.select({ id: s.pages.id }).from(s.pages).where(eq(s.pages.slug, slug)).limit(1);
    if (dupe && dupe.id !== id) throw new CatalogError("slug");
    if (id) await db.update(s.pages).set({ slug, title, body, published }).where(eq(s.pages.id, id));
    else pid = (await db.insert(s.pages).values({ slug, title, body, published }).returning({ id: s.pages.id }))[0].id;
    await audit(me.id, id ? "update" : "create", "page", pid, { slug, title, published });
    updateTag("content");
    revalidatePath("/", "layout");
  } catch (e) { err = errCode(e); }
  return go(err ? back : `${base()}/content/pages/${pid}`, err ? { err } : { ok: id ? "saved" : "created" });
}

export async function deletePageAction(form: FormData) {
  const me = await requireStaff("admin");
  const id = int(form.get("id"), 1);
  if (!id) return go(`${base()}/content`, { err: "invalid" });
  return run(`${base()}/content`, "deleted", async () => {
    await db.delete(s.pages).where(eq(s.pages.id, id));
    await audit(me.id, "delete", "page", id);
    updateTag("content");
    revalidatePath("/", "layout");
  });
}

/** Текст интерфейса существует в файле переводов и не относится к админке. */
function editableKey(path: string) {
  if (!/^[a-zA-Z0-9_.]{1,120}$/.test(path) || path.startsWith("admin.")) return false;
  let node: unknown = ru;
  for (const k of path.split(".")) {
    if (!node || typeof node !== "object" || !(k in node)) return false;
    node = (node as Record<string, unknown>)[k];
  }
  return typeof node === "string";
}

/** Имена подстановок {n}, {name} в тексте. */
function argNames(els: MessageFormatElement[], out = new Set<string>()) {
  for (const e of els) {
    if (e.type !== TYPE.literal && e.type !== TYPE.pound && "value" in e && typeof e.value === "string") out.add(e.value);
    if ("options" in e) for (const o of Object.values(e.options)) argNames(o.value, out);
    if (e.type === TYPE.tag) argNames(e.children, out);
  }
  return out;
}

/** Исправленный текст должен разбираться и использовать те же подстановки, что и исходный, — иначе упадёт страница. */
function validText(key: string, text: string) {
  if (!text) return true;
  let node: unknown = ru;
  for (const k of key.split(".")) node = (node as Record<string, unknown>)[k];
  try {
    const want = [...argNames(parse(String(node)))].sort().join();
    return [...argNames(parse(text))].sort().join() === want;
  } catch { return false; }
}

export async function saveTextsAction(form: FormData) {
  const me = await requireStaff("admin");
  const ns = str(form.get("ns"), 40);
  const back = `${base()}/content/texts?ns=${encodeURIComponent(ns)}`;
  const keys = form.getAll("key").map(String).slice(0, 400);
  if (!keys.every(editableKey)) return go(back, { err: "invalid" });
  const broken = keys.find((k) => !validText(k, str(form.get(`ru:${k}`), 2000)) || !validText(k, str(form.get(`uz:${k}`), 2000)));
  if (broken) return go(back, { err: "placeholders" });
  return run(back, "saved", async () => {
    const changed: string[] = [];
    await db.transaction(async (tx) => {
      for (const key of keys) {
        const v = { ru: str(form.get(`ru:${key}`), 2000), uz: str(form.get(`uz:${key}`), 2000) };
        const dbKey = `msg:${key}`;
        if (form.get(`reset:${key}`) === "on" || (!v.ru && !v.uz)) {
          const r = await tx.delete(s.contentBlocks).where(eq(s.contentBlocks.key, dbKey)).returning({ key: s.contentBlocks.key });
          if (r.length) changed.push(key);
          continue;
        }
        const [old] = await tx.select({ value: s.contentBlocks.value }).from(s.contentBlocks).where(eq(s.contentBlocks.key, dbKey)).limit(1);
        if (old && old.value.ru === v.ru && old.value.uz === v.uz) continue;
        await tx.insert(s.contentBlocks).values({ key: dbKey, type: "text", value: v }).onConflictDoUpdate({ target: s.contentBlocks.key, set: { value: v } });
        changed.push(key);
      }
    });
    if (changed.length) await audit(me.id, "update", "texts", ns, { keys: changed });
    updateTag("content");
    revalidatePath("/", "layout");
  });
}

// ─── Оплата ───
export async function savePaymentAction(form: FormData) {
  const me = await requireStaff("admin");
  const back = `${base()}/payments`;
  const provider = str(form.get("provider"), 20) as (typeof PROVIDERS)[number];
  const mode = str(form.get("mode"), 20) as (typeof MODES)[number];
  const sort = int(form.get("sort"), 0, 100);
  if (!PROVIDERS.includes(provider) || !MODES.includes(mode) || sort == null) return go(back, { err: "invalid" });
  return run(back, "saved", async () => {
    const old = await setPaymentMethod(provider, mode, sort);
    await audit(me.id, "update", "payment", provider, { from: { mode: old?.mode, sort: old?.sort }, to: { mode, sort } });
    revalidatePath("/", "layout");
  });
}

// ─── Настройки ───
export async function saveSettingsAction(form: FormData) {
  const me = await requireStaff("admin");
  const back = `${base()}/settings`;
  const phone = (v: string) => v.replace(/[^\d+]/g, "");
  const handle = (v: string) => v.replace(/^https?:\/\/(t\.me|(www\.)?instagram\.com)\//, "").replace(/^@/, "").replace(/\/$/, "");
  const value = {
    phone: phone(str(form.get("phone"), 30)), phone2: phone(str(form.get("phone2"), 30)),
    email: str(form.get("email"), 120), telegram: handle(str(form.get("telegram"), 80)), instagram: handle(str(form.get("instagram"), 80)),
    address: pair(form, "address", 300), hours: pair(form, "hours", 120),
    seoTitle: pair(form, "seoTitle", 70), seoDescription: pair(form, "seoDescription", 170),
  };
  const bad = [value.phone, value.phone2].some((p) => p && !/^\+?\d{7,15}$/.test(p))
    || (value.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.email))
    || [value.telegram, value.instagram].some((h) => h && !/^[A-Za-z0-9_.]{2,40}$/.test(h));
  if (bad) return go(back, { err: "invalid" });
  return run(back, "saved", async () => {
    const before = await readSettingRaw("site");
    await saveSetting("site", value);
    await audit(me.id, "update", "settings", "site", { from: before, to: value });
    updateTag("settings");
    revalidatePath("/", "layout");
  });
}
