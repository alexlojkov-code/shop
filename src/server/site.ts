import "server-only";
import { asc, eq, like } from "drizzle-orm";
import { unstable_cache } from "next/cache";
import { db, dbReady, schema as s } from "@/db";
import { WASTE } from "@/lib/calc";

type I18n = { ru: string; uz: string };
export type SiteSettings = {
  phone: string; phone2: string; email: string; telegram: string; instagram: string;
  address: I18n; hours: I18n; seoTitle: I18n; seoDescription: I18n;
};
const EMPTY: I18n = { ru: "", uz: "" };
export const SITE_DEFAULTS: SiteSettings = {
  phone: "+998992072020", phone2: "", email: "", telegram: "", instagram: "",
  address: EMPTY, hours: EMPTY, seoTitle: EMPTY, seoDescription: EMPTY,
};

/** Во время сборки базы может не быть — тогда берём значения по умолчанию. */
const building = () => process.env.NEXT_PHASE === "phase-production-build";

async function readSetting<T>(key: string): Promise<T | null> {
  if (building()) return null;
  try {
    await dbReady();
    const [row] = await db.select({ value: s.settings.value }).from(s.settings).where(eq(s.settings.key, key)).limit(1);
    return (row?.value as T) ?? null;
  } catch (e) {
    console.error("settings", key, e);
    return null;
  }
}

export const getSiteSettings = unstable_cache(
  async (): Promise<SiteSettings> => ({ ...SITE_DEFAULTS, ...((await readSetting<Partial<SiteSettings>>("site")) ?? {}) }),
  ["site-settings"], { tags: ["settings"] },
);

/** Запас на подрезку по категориям: значения из админки поверх стандартных. */
export const getWaste = unstable_cache(
  async (): Promise<Record<string, number>> => ({ ...WASTE, ...((await readSetting<Record<string, number>>("calc.waste")) ?? {}) }),
  ["calc-waste"], { tags: ["settings"] },
);

/** Тексты интерфейса, изменённые в админке: { "home.title": {ru, uz} }. */
export const getMessageOverrides = unstable_cache(
  async (): Promise<Record<string, I18n>> => {
    if (building()) return {};
    try {
      await dbReady();
      const rows = await db.select({ key: s.contentBlocks.key, value: s.contentBlocks.value }).from(s.contentBlocks).where(like(s.contentBlocks.key, "msg:%"));
      return Object.fromEntries(rows.map((r) => [r.key.slice(4), r.value]));
    } catch (e) {
      console.error("messages", e);
      return {};
    }
  },
  ["msg-overrides"], { tags: ["content"] },
);

export const getPublishedPages = unstable_cache(
  async () => {
    if (building()) return [];
    try {
      await dbReady();
      return await db.select({ slug: s.pages.slug, title: s.pages.title }).from(s.pages).where(eq(s.pages.published, true)).orderBy(asc(s.pages.id));
    } catch { return []; }
  },
  ["pages-published"], { tags: ["content"] },
);

export async function getPublicPage(slug: string) {
  if (!/^[a-z0-9-]{1,60}$/.test(slug)) return null;
  await dbReady();
  const [p] = await db.select().from(s.pages).where(eq(s.pages.slug, slug)).limit(1);
  return p?.published ? p : null;
}

/** Наложить правки поверх файла переводов. Меняем только существующие строки. */
export function applyOverrides(messages: Record<string, unknown>, overrides: Record<string, I18n>, locale: "ru" | "uz") {
  const out = structuredClone(messages);
  for (const [path, v] of Object.entries(overrides)) {
    const text = v[locale];
    if (!text) continue;
    const keys = path.split(".");
    let node = out as Record<string, unknown>;
    for (const k of keys.slice(0, -1)) {
      if (!node[k] || typeof node[k] !== "object") { node = {}; break; }
      node = node[k] as Record<string, unknown>;
    }
    const last = keys.at(-1)!;
    if (typeof node[last] === "string") node[last] = text;
  }
  return out;
}
