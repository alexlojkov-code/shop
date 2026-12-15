import Image from "next/image";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { formatUzs, tr } from "@/lib/money";
import { FLAGS, PRODUCT_STATUSES, listProductsAdmin, productFormOptions, type Flag } from "@/server/admin/products";
import { bulkProductsAction } from "@/app/actions/admin/products";
import { CategoryOptions } from "../category-options";
import { Notice } from "../notice";
import { Pager } from "../pager";
import { SelectAll } from "../select-all";
import type { StaffArea } from "../shell";
import { ui } from "../ui";

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export async function ProductsPage({ area, sp }: { area: StaffArea; sp: SP }) {
  const q = one(sp.q)?.trim().slice(0, 80) || undefined;
  const cat = Number(one(sp.cat)) || undefined;
  const statusRaw = one(sp.status);
  const status = statusRaw && (PRODUCT_STATUSES as readonly string[]).includes(statusRaw) ? statusRaw : undefined;
  const flagRaw = one(sp.flag) as Flag | undefined;
  const flag = flagRaw && FLAGS.includes(flagRaw) ? flagRaw : undefined;
  const page = Math.min(Math.max(Number(one(sp.page)) || 1, 1), 1000);
  const [t, tc, td, tu, locale, data, opts] = await Promise.all([
    getTranslations("admin.products"), getTranslations("admin.common"), getTranslations("admin.dashboard"), getTranslations("unit"),
    getLocale(), listProductsAdmin({ q, cat, status, flag, page }), productFormOptions(),
  ]);
  const L = locale as "ru" | "uz";
  const params = { q, cat: cat ? String(cat) : undefined, status, flag };
  const hereQs = new URLSearchParams(Object.entries({ ...params, page: page > 1 ? String(page) : undefined }).filter(([, v]) => v) as [string, string][]).toString();
  const here = `${area.base}/products${hereQs ? `?${hereQs}` : ""}`;
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className={ui.h1}>{t("title")}</h1>
        <Link href={`${area.base}/products/new`} className={ui.btn}>{t("new")}</Link>
      </div>
      <Notice sp={sp} />
      <form method="get" role="search" className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-[2fr_1.4fr_1fr_1.2fr_auto]">
        <label className={ui.label}>{t("search")}<input name="q" defaultValue={q} className={ui.input} placeholder={t("searchPh")} /></label>
        <label className={ui.label}>{t("category")}
          <select name="cat" defaultValue={cat ?? ""} className={ui.select}><option value="">{tc("all")}</option><CategoryOptions cats={opts.categories} locale={L} /></select>
        </label>
        <label className={ui.label}>{t("status")}
          <select name="status" defaultValue={status ?? ""} className={ui.select}><option value="">{tc("all")}</option>{PRODUCT_STATUSES.map((s) => <option key={s} value={s}>{t(`st_${s}`)}</option>)}</select>
        </label>
        <label className={ui.label}>{t("problem")}
          <select name="flag" defaultValue={flag ?? ""} className={ui.select}><option value="">{tc("none")}</option>{FLAGS.map((f) => <option key={f} value={f}>{td(`p_${f}`)}</option>)}</select>
        </label>
        <div className="flex items-end gap-2">
          <button className={ui.btn}>{tc("apply")}</button>
          {(q || cat || status || flag) && <Link href={`${area.base}/products`} className={ui.btnGhost}>{tc("reset")}</Link>}
        </div>
      </form>
      <p className="mt-4 text-sm text-ink-soft">{tc("found", { n: data.total })}</p>

      {data.rows.length === 0 ? <p className="mt-6 text-ink-soft">{t("empty")}</p> : (
        <form action={bulkProductsAction} className="mt-3">
          <input type="hidden" name="area" value={area.kind} />
          <input type="hidden" name="back" value={here} />
          <div className="overflow-x-auto">
            <table className={ui.table}>
              <thead><tr>
                <th className={`${ui.th} w-8`}><SelectAll label={t("selectAll")} /></th>
                <th className={`${ui.th} min-w-56`}>{t("product")}</th><th className={`${ui.th} hidden md:table-cell`}>{t("category")}</th>
                <th className={`${ui.th} text-right`}>{t("price")}</th><th className={`${ui.th} text-right`}>{t("stock")}</th><th className={ui.th}>{t("status")}</th>
              </tr></thead>
              <tbody>
                {data.rows.map((p) => (
                  <tr key={p.id} className="hover:bg-ink/[0.03]">
                    <td className={ui.td}><input type="checkbox" name="ids" value={p.id} aria-label={tr(p.name, L)} className="size-4 accent-ink" /></td>
                    <td className={ui.td}>
                      <div className="flex items-center gap-3">
                        <span className="relative size-11 shrink-0 overflow-hidden rounded-lg border border-grout bg-white">
                          {p.image ? <Image src={p.image} alt="" fill sizes="44px" className="object-contain p-0.5" /> : null}
                        </span>
                        <span className="min-w-0">
                          <Link className="font-medium hover:underline [overflow-wrap:anywhere]" href={`${area.base}/products/${p.id}`}>{tr(p.name, L) || p.sku}</Link>
                          <span className="block text-xs text-ink-soft">{p.sku}{p.isDemo ? ` · ${t("demo")}` : ""}{!p.name.uz ? ` · ${t("noUz")}` : ""}</span>
                        </span>
                      </div>
                    </td>
                    <td className={`${ui.td} hidden text-ink-soft md:table-cell`}>{tr(p.category, L)}</td>
                    <td className={`${ui.td} whitespace-nowrap text-right tabular-nums`}>{formatUzs(p.price, L)}<span className="block text-xs text-ink-soft">{tu(p.unit)}</span></td>
                    <td className={`${ui.td} text-right tabular-nums ${p.stock <= 0 ? "font-semibold text-danger" : ""}`}>{p.stock}</td>
                    <td className={`${ui.td} whitespace-nowrap`}>{t(`st_${p.status}`)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <fieldset className={`${ui.card} mt-4`}>
            <legend className="px-1 font-semibold">{t("bulkTitle")}</legend>
            <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[1.4fr_1fr_1fr_auto]">
              <label className={ui.label}>{t("bulkOp")}
                <select name="op" className={ui.select} defaultValue="pricePct">
                  <option value="pricePct">{t("op_pricePct")}</option>
                  <option value="stock">{t("op_stock")}</option>
                  {PRODUCT_STATUSES.map((s) => <option key={s} value={s}>{t("op_status", { status: t(`st_${s}`) })}</option>)}
                </select>
              </label>
              <label className={ui.label}>{t("pct")}<input name="pct" inputMode="decimal" className={ui.input} placeholder="+10 / −5" /><span className={ui.hint}>{t("pctHint")}</span></label>
              <label className={ui.label}>{t("stockValue")}<input name="stockValue" inputMode="numeric" className={ui.input} /><span className={ui.hint}>{t("stockHint")}</span></label>
              <button className={ui.btn}>{t("bulkApply")}</button>
            </div>
          </fieldset>
        </form>
      )}
      <Pager path={`${area.base}/products`} params={params} page={page} pages={data.pages} />
    </>
  );
}
