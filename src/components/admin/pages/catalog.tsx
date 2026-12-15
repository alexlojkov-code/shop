import { getLocale, getTranslations } from "next-intl/server";
import { formatUzs, tr } from "@/lib/money";
import { catalogOverview } from "@/server/admin/catalog";
import {
  deleteBrandAction, deleteCategoryAction, deleteCollectionAction, saveBrandAction, saveCategoryAction, saveCollectionAction, saveKitAction,
} from "@/app/actions/admin/site";
import { Link } from "@/i18n/navigation";
import { ConfirmButton } from "../confirm-button";
import { Notice } from "../notice";
import { SubmitButton } from "../submit-button";
import type { StaffArea } from "../shell";
import { ui } from "../ui";

type SP = Record<string, string | string[] | undefined>;
type I18n = { ru: string; uz: string };

function NamePair({ value, max = 100, tc }: { value?: I18n; max?: number; tc: (k: string) => string }) {
  return (
    <>
      <label className={ui.label}>{tc("ru")}<input name="name_ru" required maxLength={max} defaultValue={value?.ru} className={ui.input} /></label>
      <label className={ui.label}>{tc("uz")}<input name="name_uz" maxLength={max} lang="uz-Latn" defaultValue={value?.uz} className={ui.input} /></label>
    </>
  );
}

export async function CatalogPage({ area, sp }: { area: StaffArea; sp: SP }) {
  const [t, tc, locale, data] = await Promise.all([getTranslations("admin.catalog"), getTranslations("admin.common"), getLocale(), catalogOverview()]);
  const L = locale as "ru" | "uz";
  // У раздела считаем и товары его подкатегорий.
  const cats = data.cats.map((c) => (c.parentId ? c : { ...c, n: c.n + data.cats.filter((x) => x.parentId === c.id).reduce((a, x) => a + x.n, 0) }));
  const roots = cats.filter((c) => !c.parentId);
  const ordered = roots.flatMap((r) => [r, ...cats.filter((c) => c.parentId === r.id)]);
  const orphans = cats.filter((c) => c.parentId && !roots.some((r) => r.id === c.parentId));
  const catForm = (c?: (typeof data.cats)[number]) => (
    <form action={saveCategoryAction} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1fr_6rem_auto] lg:items-end">
      {c && <input type="hidden" name="id" value={c.id} />}
      <NamePair value={c?.name} tc={tc} />
      <label className={ui.label}>{t("slug")}<input name="slug" required maxLength={60} pattern="[a-z0-9]+(-[a-z0-9]+)*" defaultValue={c?.slug} className={ui.input} /></label>
      <label className={ui.label}>{t("parent")}
        <select name="parentId" defaultValue={c?.parentId ?? ""} className={ui.select}>
          <option value="">{t("topLevel")}</option>
          {roots.filter((r) => r.id !== c?.id).map((r) => <option key={r.id} value={r.id}>{tr(r.name, L)}</option>)}
        </select>
      </label>
      <label className={ui.label}>{t("sort")}<input name="sort" inputMode="numeric" defaultValue={c?.sort ?? 0} className={ui.input} /></label>
      <SubmitButton>{c ? tc("save") : tc("add")}</SubmitButton>
    </form>
  );
  return (
    <>
      <h1 className={ui.h1}>{t("title")}</h1>
      <p className={ui.lead}>{t("intro")}</p>
      <nav aria-label={t("sections")} className="mt-4 flex flex-wrap gap-2">
        {(["categories", "brands", "collections", "kits"] as const).map((k) => <a key={k} href={`#${k}`} className={ui.btnGhost}>{t(k)}</a>)}
      </nav>
      <Notice sp={sp} />

      <section id="categories" aria-labelledby="h-cat" className="mt-8 scroll-mt-24">
        <h2 id="h-cat" className={ui.h2}>{t("categories")}</h2>
        <p className={ui.hint}>{t("categoriesHint")}</p>
        <ul className="mt-3 border-t-2 border-ink">
          {[...ordered, ...orphans].map((c) => (
            <li key={c.id} className="border-b border-grout">
              <details className="group">
                <summary className={`flex cursor-pointer flex-wrap items-baseline gap-x-3 py-2.5 ${c.parentId ? "pl-6" : "font-semibold"}`}>
                  <span className="[overflow-wrap:anywhere]">{tr(c.name, L)}</span>
                  <span className="text-xs text-ink-soft">/{c.slug}</span>
                  {!c.name.uz && <span className="text-xs text-danger">{t("noUz")}</span>}
                  <span className="ml-auto text-sm tabular-nums text-ink-soft">
                    <Link className="hover:underline" href={`${area.base}/products?cat=${c.id}`}>{t("productsN", { n: c.n })}</Link>
                  </span>
                </summary>
                <div className="space-y-3 pb-4">
                  {catForm(c)}
                  <form action={deleteCategoryAction}>
                    <input type="hidden" name="id" value={c.id} />
                    <ConfirmButton question={t("confirmDelete")}>{tc("delete")}</ConfirmButton>
                  </form>
                </div>
              </details>
            </li>
          ))}
        </ul>
        <div className={`${ui.card} mt-4`}><h3 className="mb-3 font-semibold">{t("newCategory")}</h3>{catForm()}</div>
      </section>

      <section id="brands" aria-labelledby="h-br" className="mt-12 scroll-mt-24">
        <h2 id="h-br" className={ui.h2}>{t("brands")}</h2>
        <ul className="mt-3 border-t-2 border-ink">
          {data.brands.map((b) => (
            <li key={b.id} className="border-b border-grout">
              <details>
                <summary className="flex cursor-pointer flex-wrap items-baseline gap-x-3 py-2.5">
                  <span className="font-medium [overflow-wrap:anywhere]">{b.name}</span>
                  {b.country && <span className="text-xs text-ink-soft">{b.country}</span>}
                  <span className="ml-auto text-sm tabular-nums text-ink-soft">{t("productsN", { n: b.n })}</span>
                </summary>
                <div className="flex flex-wrap items-end gap-3 pb-4">
                  <form action={saveBrandAction} className="flex flex-wrap items-end gap-3">
                    <input type="hidden" name="id" value={b.id} />
                    <label className={ui.label}>{t("brandName")}<input name="name" required maxLength={80} defaultValue={b.name} className={ui.input} /></label>
                    <label className={ui.label}>{t("country")}<input name="country" maxLength={60} defaultValue={b.country ?? ""} className={ui.input} /></label>
                    <SubmitButton>{tc("save")}</SubmitButton>
                  </form>
                  <form action={deleteBrandAction}><input type="hidden" name="id" value={b.id} /><ConfirmButton question={t("confirmDelete")}>{tc("delete")}</ConfirmButton></form>
                </div>
              </details>
            </li>
          ))}
        </ul>
        <form action={saveBrandAction} className={`${ui.card} mt-4 flex flex-wrap items-end gap-3`}>
          <label className={ui.label}>{t("brandName")}<input name="name" required maxLength={80} className={ui.input} /></label>
          <label className={ui.label}>{t("country")}<input name="country" maxLength={60} className={ui.input} /></label>
          <SubmitButton>{t("addBrand")}</SubmitButton>
        </form>
      </section>

      <section id="collections" aria-labelledby="h-col" className="mt-12 scroll-mt-24">
        <h2 id="h-col" className={ui.h2}>{t("collections")}</h2>
        <p className={ui.hint}>{t("collectionsHint")}</p>
        <ul className="mt-3 border-t-2 border-ink">
          {data.collections.map((c) => (
            <li key={c.id} className="border-b border-grout">
              <details>
                <summary className="flex cursor-pointer flex-wrap items-baseline gap-x-3 py-2.5">
                  <span className="font-medium [overflow-wrap:anywhere]">{tr(c.name, L)}</span>
                  <span className="text-xs text-ink-soft">/{c.slug}</span>
                  <span className="ml-auto text-sm tabular-nums text-ink-soft">{t("productsN", { n: c.n })}</span>
                </summary>
                <div className="space-y-3 pb-4">
                  <form action={saveCollectionAction} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_6rem_auto] lg:items-end">
                    <input type="hidden" name="id" value={c.id} />
                    <NamePair value={c.name} tc={tc} />
                    <label className={ui.label}>{t("slug")}<input name="slug" required maxLength={60} defaultValue={c.slug} className={ui.input} /></label>
                    <label className={ui.label}>{t("sort")}<input name="sort" inputMode="numeric" defaultValue={c.sort} className={ui.input} /></label>
                    <SubmitButton>{tc("save")}</SubmitButton>
                  </form>
                  <form action={deleteCollectionAction}><input type="hidden" name="id" value={c.id} /><ConfirmButton question={t("confirmDeleteCollection")}>{tc("delete")}</ConfirmButton></form>
                </div>
              </details>
            </li>
          ))}
        </ul>
        <form action={saveCollectionAction} className={`${ui.card} mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_6rem_auto] lg:items-end`}>
          <NamePair tc={tc} />
          <label className={ui.label}>{t("slug")}<input name="slug" required maxLength={60} pattern="[a-z0-9]+(-[a-z0-9]+)*" className={ui.input} /></label>
          <label className={ui.label}>{t("sort")}<input name="sort" inputMode="numeric" defaultValue={0} className={ui.input} /></label>
          <SubmitButton>{t("addCollection")}</SubmitButton>
        </form>
      </section>

      <section id="kits" aria-labelledby="h-kit" className="mt-12 scroll-mt-24">
        <h2 id="h-kit" className={ui.h2}>{t("kits")}</h2>
        <p className={ui.hint}>{t("kitsHint")}</p>
        {data.kits.length === 0 ? <p className="mt-2 text-ink-soft">{t("noKits")}</p> : data.kits.map((k) => (
          <form key={k.id} action={saveKitAction} className={`${ui.card} mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_9rem_9rem_auto_auto] lg:items-end`}>
            <input type="hidden" name="id" value={k.id} />
            <NamePair value={k.name} max={150} tc={tc} />
            <label className={ui.label}>{t("kitPrice")}<input name="price" required inputMode="numeric" defaultValue={k.priceUzs} className={ui.input} /><span className={ui.hint}>{k.priceUzs === 0 ? t("free") : formatUzs(k.priceUzs, L)}</span></label>
            <label className={ui.label}>{t("kitOldPrice")}<input name="oldPrice" inputMode="numeric" defaultValue={k.oldPriceUzs ?? ""} className={ui.input} /></label>
            <label className="flex items-center gap-2 pb-3 text-sm"><input type="checkbox" name="active" defaultChecked={k.active} className="size-4 accent-ink" />{t("kitActive")}</label>
            <SubmitButton>{tc("save")}</SubmitButton>
            <p className="text-xs text-ink-soft sm:col-span-2 lg:col-span-6">/{k.slug} · {t("kitItems", { n: k.n })}</p>
          </form>
        ))}
      </section>
    </>
  );
}
