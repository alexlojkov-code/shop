import { getLocale, getTranslations } from "next-intl/server";
import { tr } from "@/lib/money";
import { WASTE } from "@/lib/calc";
import { listTemplates, readSettingRaw } from "@/server/admin/catalog";
import { deleteTemplateAction, saveTemplateAction, saveWasteAction } from "@/app/actions/admin/site";
import { db, schema as s } from "@/db";
import { ConfirmButton } from "../confirm-button";
import { Notice } from "../notice";
import { SubmitButton } from "../submit-button";
import type { StaffArea } from "../shell";
import { ui } from "../ui";

type SP = Record<string, string | string[] | undefined>;
type Tpl = Awaited<ReturnType<typeof listTemplates>>[number];
const ROOFS = ["gable", "hip", "shed", "flat"] as const;

export async function VisualizerPage({ sp }: { area: StaffArea; sp: SP }) {
  const [t, tc, locale, tpls, waste, cats] = await Promise.all([
    getTranslations("admin.visualizer"), getTranslations("admin.common"), getLocale(), listTemplates(),
    readSettingRaw<Record<string, number>>("calc.waste"), db.select({ slug: s.categories.slug, name: s.categories.name }).from(s.categories),
  ]);
  const L = locale as "ru" | "uz";
  const catName = (slug: string) => { const c = cats.find((x) => x.slug === slug); return c ? tr(c.name, L) : slug; };
  const num = (v: unknown) => (typeof v === "number" ? String(v) : "");
  const form = (kind: "room" | "house", x?: Tpl) => {
    const p = (x?.params ?? {}) as { width?: number; length?: number; height?: number; floors?: number; floorHeight?: number; roof?: { type?: string; pitchDeg?: number; overhang?: number } };
    return (
      <form action={saveTemplateAction} className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-6 lg:items-end">
        <input type="hidden" name="kind" value={kind} />
        {x && <input type="hidden" name="id" value={x.id} />}
        <label className={`${ui.label} col-span-2 md:col-span-2`}>{tc("ru")}<input name="name_ru" required maxLength={80} defaultValue={x?.name.ru} className={ui.input} /></label>
        <label className={`${ui.label} col-span-2 md:col-span-2`}>{tc("uz")}<input name="name_uz" maxLength={80} lang="uz-Latn" defaultValue={x?.name.uz} className={ui.input} /></label>
        <label className={ui.label}>{t("slug")}<input name="slug" required maxLength={60} pattern="[a-z0-9]+(-[a-z0-9]+)*" defaultValue={x?.slug} className={ui.input} /></label>
        <label className={ui.label}>{t("sort")}<input name="sort" inputMode="numeric" defaultValue={x?.sort ?? 0} className={ui.input} /></label>
        <label className={ui.label}>{t("width")}<input name="width" required inputMode="decimal" defaultValue={num(p.width)} className={ui.input} /></label>
        <label className={ui.label}>{t("length")}<input name="length" required inputMode="decimal" defaultValue={num(p.length)} className={ui.input} /></label>
        {kind === "room" ? (
          <label className={ui.label}>{t("height")}<input name="height" required inputMode="decimal" defaultValue={num(p.height) || "2.7"} className={ui.input} /></label>
        ) : (
          <>
            <label className={ui.label}>{t("floors")}<input name="floors" required inputMode="numeric" defaultValue={num(p.floors) || "1"} className={ui.input} /></label>
            <label className={ui.label}>{t("floorHeight")}<input name="floorHeight" required inputMode="decimal" defaultValue={num(p.floorHeight) || "3"} className={ui.input} /></label>
            <label className={ui.label}>{t("roofType")}
              <select name="roofType" defaultValue={p.roof?.type ?? "gable"} className={ui.select}>{ROOFS.map((r) => <option key={r} value={r}>{t(`roof_${r}`)}</option>)}</select>
            </label>
            <label className={ui.label}>{t("pitch")}<input name="pitchDeg" required inputMode="numeric" defaultValue={num(p.roof?.pitchDeg) || "30"} className={ui.input} /></label>
            <label className={ui.label}>{t("overhang")}<input name="overhang" inputMode="decimal" defaultValue={num(p.roof?.overhang) || "0.5"} className={ui.input} /></label>
          </>
        )}
        <SubmitButton>{x ? tc("save") : tc("add")}</SubmitButton>
      </form>
    );
  };
  const list = (kind: "room" | "house") => tpls.filter((x) => x.kind === kind).map((x) => {
    const p = x.params as { width?: number; length?: number; height?: number; floors?: number };
    return (
      <li key={x.id} className="border-b border-grout">
        <details>
          <summary className="flex cursor-pointer flex-wrap items-baseline gap-x-3 py-2.5">
            <span className="font-medium [overflow-wrap:anywhere]">{tr(x.name, L)}</span>
            <span className="text-sm tabular-nums text-ink-soft">{p.width} × {p.length} {t("m")}{kind === "room" ? ` · h ${p.height}` : ` · ${t("floorsN", { n: p.floors ?? 1 })}`}</span>
          </summary>
          <div className="space-y-3 pb-4">
            {form(kind, x)}
            <form action={deleteTemplateAction}><input type="hidden" name="id" value={x.id} /><ConfirmButton question={t("confirmDelete")}>{tc("delete")}</ConfirmButton></form>
          </div>
        </details>
      </li>
    );
  });
  return (
    <>
      <h1 className={ui.h1}>{t("title")}</h1>
      <p className={ui.lead}>{t("intro")}</p>
      <Notice sp={sp} />
      <section aria-labelledby="h-rooms" className="mt-8">
        <h2 id="h-rooms" className={ui.h2}>{t("rooms")}</h2>
        <ul className="mt-3 border-t-2 border-ink">{list("room")}</ul>
        <div className={`${ui.card} mt-4`}><h3 className="mb-3 font-semibold">{t("newRoom")}</h3>{form("room")}</div>
      </section>
      <section aria-labelledby="h-houses" className="mt-12">
        <h2 id="h-houses" className={ui.h2}>{t("houses")}</h2>
        <p className={ui.hint}>{t("housesHint")}</p>
        <ul className="mt-3 border-t-2 border-ink">{list("house")}</ul>
        <div className={`${ui.card} mt-4`}><h3 className="mb-3 font-semibold">{t("newHouse")}</h3>{form("house")}</div>
      </section>
      <section id="waste" aria-labelledby="h-waste" className="mt-12 scroll-mt-24">
        <h2 id="h-waste" className={ui.h2}>{t("waste")}</h2>
        <p className={ui.lead}>{t("wasteIntro")}</p>
        <form action={saveWasteAction} className={`${ui.card} mt-4`}>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Object.entries(WASTE).map(([cat, def]) => (
              <label key={cat} className={ui.label}>{catName(cat)}
                <span className="mt-1 flex items-center gap-2">
                  <input name={`w_${cat}`} inputMode="decimal" defaultValue={String(Math.round(((waste?.[cat] ?? def) * 100) * 10) / 10)} className={`${ui.input} mt-0 w-24`} aria-describedby={`d-${cat}`} />
                  <span aria-hidden>%</span>
                </span>
                <span id={`d-${cat}`} className={ui.hint}>{t("wasteDefault", { n: Math.round(def * 1000) / 10 })}</span>
              </label>
            ))}
          </div>
          <div className="mt-4"><SubmitButton>{tc("save")}</SubmitButton></div>
        </form>
      </section>
    </>
  );
}
