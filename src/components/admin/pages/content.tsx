import { asc, eq, like } from "drizzle-orm";
import { getLocale, getTranslations } from "next-intl/server";
import { db, dbReady, schema as s } from "@/db";
import { Link } from "@/i18n/navigation";
import { tr } from "@/lib/money";
import { deletePageAction, savePageAction, saveTextsAction } from "@/app/actions/admin/site";
import ru from "../../../../messages/ru.json";
import uz from "../../../../messages/uz.json";
import { ConfirmButton } from "../confirm-button";
import { Notice } from "../notice";
import { SubmitButton } from "../submit-button";
import type { StaffArea } from "../shell";
import { ui } from "../ui";

type SP = Record<string, string | string[] | undefined>;
type Tree = { [k: string]: string | Tree };
/** Разделы текстов, которые можно править (админка — нет). */
const NAMESPACES = Object.keys(ru).filter((k) => k !== "admin" && typeof (ru as Tree)[k] === "object");

function flatten(tree: Tree, prefix = ""): [string, string][] {
  return Object.entries(tree).flatMap(([k, v]) => (typeof v === "string" ? [[`${prefix}${k}`, v] as [string, string]] : flatten(v, `${prefix}${k}.`)));
}
const pick = (tree: Tree, path: string) => path.split(".").reduce<unknown>((n, k) => (n && typeof n === "object" ? (n as Tree)[k] : undefined), tree);

export async function ContentPage({ area, sp }: { area: StaffArea; sp: SP }) {
  await dbReady();
  const [t, locale, pages] = await Promise.all([getTranslations("admin.content"), getLocale(), db.select().from(s.pages).orderBy(asc(s.pages.id))]);
  const L = locale as "ru" | "uz";
  return (
    <>
      <h1 className={ui.h1}>{t("title")}</h1>
      <p className={ui.lead}>{t("intro")}</p>
      <Notice sp={sp} />
      <section aria-labelledby="h-pages" className="mt-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="h-pages" className={ui.h2}>{t("pages")}</h2>
          <Link href={`${area.base}/content/pages/new`} className={ui.btn}>{t("newPage")}</Link>
        </div>
        <p className={ui.hint}>{t("pagesHint")}</p>
        {pages.length === 0 ? <p className="mt-3 text-ink-soft">{t("noPages")}</p> : (
          <ul className="mt-3 border-t-2 border-ink">
            {pages.map((p) => (
              <li key={p.id} className="flex flex-wrap items-baseline gap-x-3 border-b border-grout py-2.5">
                <Link href={`${area.base}/content/pages/${p.id}`} className="font-medium hover:underline [overflow-wrap:anywhere]">{tr(p.title, L)}</Link>
                <span className="text-xs text-ink-soft">/info/{p.slug}</span>
                <span className={`ml-auto text-sm ${p.published ? "" : "text-ink-soft"}`}>{p.published ? t("published") : t("draft")}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby="h-texts" className="mt-12">
        <h2 id="h-texts" className={ui.h2}>{t("texts")}</h2>
        <p className={ui.lead}>{t("textsIntro")}</p>
        <ul className="mt-4 flex flex-wrap gap-2">
          {NAMESPACES.map((ns) => <li key={ns}><Link href={`${area.base}/content/texts?ns=${ns}`} className={ui.btnGhost}>{t.has(`ns_${ns}`) ? t(`ns_${ns}`) : ns}</Link></li>)}
        </ul>
      </section>
    </>
  );
}

export async function PageEditPage({ area, id, sp }: { area: StaffArea; id: number | null; sp: SP }) {
  await dbReady();
  const [t, tc, locale] = await Promise.all([getTranslations("admin.content"), getTranslations("admin.common"), getLocale()]);
  const [p] = id ? await db.select().from(s.pages).where(eq(s.pages.id, id)).limit(1) : [null];
  if (id && !p) return <><h1 className={ui.h1}>{t("pageNotFound")}</h1><p className="mt-4"><Link className={ui.link} href={`${area.base}/content`}>{t("back")}</Link></p></>;
  return (
    <>
      <p><Link className={ui.link} href={`${area.base}/content`}>{t("back")}</Link></p>
      <h1 className={`${ui.h1} mt-4 [overflow-wrap:anywhere]`}>{p ? tr(p.title, locale as "ru" | "uz") : t("newPage")}</h1>
      {p?.published && <p className="mt-2"><Link className={ui.link} href={`/info/${p.slug}`}>{t("openOnSite")}</Link></p>}
      <Notice sp={sp} />
      <form action={savePageAction} className="mt-6 space-y-4">
        {p && <input type="hidden" name="id" value={p.id} />}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_1fr_1fr]">
          <label className={ui.label}>{t("titleRu")}<input name="title_ru" required maxLength={150} defaultValue={p?.title.ru} className={ui.input} /></label>
          <label className={ui.label}>{t("titleUz")}<input name="title_uz" maxLength={150} lang="uz-Latn" defaultValue={p?.title.uz} className={ui.input} /></label>
          <label className={ui.label}>{t("slug")}<input name="slug" required maxLength={60} pattern="[a-z0-9]+(-[a-z0-9]+)*" defaultValue={p?.slug} className={ui.input} /><span className={ui.hint}>{t("slugHint")}</span></label>
        </div>
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          <label className={ui.label}>{t("bodyRu")}<textarea name="body_ru" rows={16} maxLength={20000} defaultValue={p?.body.ru} className={ui.input} /></label>
          <label className={ui.label}>{t("bodyUz")}<textarea name="body_uz" rows={16} maxLength={20000} lang="uz-Latn" defaultValue={p?.body.uz} className={ui.input} /></label>
        </div>
        <p className={ui.hint}>{t("bodyHint")}</p>
        <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" name="published" defaultChecked={p?.published} className="size-4 accent-ink" />{t("publish")}</label>
        <div className="flex flex-wrap gap-3"><SubmitButton>{p ? tc("save") : t("create")}</SubmitButton></div>
      </form>
      {p && (
        <form action={deletePageAction} className="mt-8 border-t border-grout pt-4">
          <input type="hidden" name="id" value={p.id} />
          <ConfirmButton question={t("confirmDelete")}>{t("deletePage")}</ConfirmButton>
        </form>
      )}
    </>
  );
}

export async function TextsPage({ area, sp }: { area: StaffArea; sp: SP }) {
  const nsRaw = typeof sp.ns === "string" ? sp.ns : NAMESPACES[0];
  const ns = NAMESPACES.includes(nsRaw) ? nsRaw : NAMESPACES[0];
  await dbReady();
  const [t, tc, rows] = await Promise.all([
    getTranslations("admin.content"), getTranslations("admin.common"),
    db.select().from(s.contentBlocks).where(like(s.contentBlocks.key, `msg:${ns}.%`)),
  ]);
  const over = new Map(rows.map((r) => [r.key.slice(4), r.value]));
  const items = flatten((ru as Tree)[ns] as Tree, `${ns}.`);
  return (
    <>
      <p><Link className={ui.link} href={`${area.base}/content`}>{t("back")}</Link></p>
      <h1 className={`${ui.h1} mt-4`}>{t("texts")}: {t.has(`ns_${ns}`) ? t(`ns_${ns}`) : ns}</h1>
      <p className={ui.lead}>{t("textsEditHint")}</p>
      <nav aria-label={t("texts")} className="mt-4 flex flex-wrap gap-2">
        {NAMESPACES.map((n) => <Link key={n} href={`${area.base}/content/texts?ns=${n}`} aria-current={n === ns ? "page" : undefined} className={`${ui.btnGhost} aria-[current=page]:border-ink aria-[current=page]:bg-ink aria-[current=page]:text-paper`}>{t.has(`ns_${n}`) ? t(`ns_${n}`) : n}</Link>)}
      </nav>
      <Notice sp={sp} />
      <form action={saveTextsAction} className="mt-6">
        <input type="hidden" name="ns" value={ns} />
        <ul className="border-t-2 border-ink">
          {items.map(([key, ruDefault]) => {
            const uzDefault = String(pick(uz as Tree, key) ?? "");
            const o = over.get(key);
            const long = ruDefault.length > 70;
            const Field = long ? "textarea" : "input";
            return (
              <li key={key} className="grid grid-cols-1 gap-3 border-b border-grout py-3 lg:grid-cols-[12rem_1fr_1fr]">
                <input type="hidden" name="key" value={key} />
                <div className="text-xs text-ink-soft [overflow-wrap:anywhere]">
                  {key.slice(ns.length + 1)}
                  {o && <label className="mt-2 flex items-center gap-1.5 text-ink"><input type="checkbox" name={`reset:${key}`} className="size-4 accent-ink" />{t("reset")}</label>}
                </div>
                {(["ru", "uz"] as const).map((l) => (
                  <label key={l} className={ui.label}>
                    <span className="sr-only">{tc(l)} — {key}</span>
                    <Field name={`${l}:${key}`} defaultValue={o?.[l] ?? ""} placeholder={l === "ru" ? ruDefault : uzDefault} maxLength={2000}
                      {...(long ? { rows: 3 } : {})} lang={l === "uz" ? "uz-Latn" : "ru"} className={`${ui.input} mt-0 text-sm ${o?.[l] ? "border-ink" : ""}`} />
                  </label>
                ))}
              </li>
            );
          })}
        </ul>
        <div className="sticky bottom-0 -mx-4 border-t border-grout bg-paper/95 px-4 py-3 backdrop-blur"><SubmitButton>{tc("save")}</SubmitButton></div>
      </form>
    </>
  );
}
