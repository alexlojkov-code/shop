import Image from "next/image";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { tr } from "@/lib/money";
import { getProductAdmin, productFormOptions, PRODUCT_STATUSES, SURFACES, UNITS } from "@/server/admin/products";
import { uploadsEnabled } from "@/server/admin/upload";
import { saveProductAction } from "@/app/actions/admin/products";
import { CategoryOptions } from "../category-options";
import { Notice } from "../notice";
import { SubmitButton } from "../submit-button";
import type { StaffArea } from "../shell";
import { ui } from "../ui";

type SP = Record<string, string | string[] | undefined>;
const specsText = (rows: [string, string][]) => rows.map(([k, v]) => (v ? `${k}: ${v}` : k)).join("\n");

export async function ProductEditPage({ area, id, sp }: { area: StaffArea; id: number | null; sp: SP }) {
  const [t, tc, tu, ts, locale, opts, data] = await Promise.all([
    getTranslations("admin.products"), getTranslations("admin.common"), getTranslations("unit"), getTranslations("admin.surfaces"),
    getLocale(), productFormOptions(), id ? getProductAdmin(id) : Promise.resolve(null),
  ]);
  const L = locale as "ru" | "uz";
  if (id && !data) return <><h1 className={ui.h1}>{t("notFound")}</h1><p className="mt-4"><Link className={ui.link} href={`${area.base}/products`}>{t("back")}</Link></p></>;
  const p = data?.product;
  const v = data?.visual;
  const uploads = uploadsEnabled();
  const pair = (key: string, label: string, val: { ru: string; uz: string } | undefined, opts2: { area?: boolean; rows?: number; required?: boolean; max?: number } = {}) => (
    <fieldset className="grid grid-cols-1 gap-3 md:grid-cols-2">
      <legend className="mb-1 text-sm font-semibold">{label}</legend>
      {(["ru", "uz"] as const).map((l) => (
        <label key={l} className={ui.label}>{tc(l)}
          {opts2.area
            ? <textarea name={`${key}_${l}`} rows={opts2.rows ?? 4} defaultValue={val?.[l] ?? ""} maxLength={opts2.max} lang={l === "uz" ? "uz-Latn" : "ru"} className={ui.input} />
            : <input name={`${key}_${l}`} defaultValue={val?.[l] ?? ""} required={opts2.required && l === "ru"} maxLength={opts2.max} lang={l === "uz" ? "uz-Latn" : "ru"} className={ui.input} />}
        </label>
      ))}
    </fieldset>
  );
  return (
    <>
      <p><Link className={ui.link} href={`${area.base}/products`}>{t("back")}</Link></p>
      <h1 className={`${ui.h1} mt-4 [overflow-wrap:anywhere]`}>{p ? tr(p.name, L) : t("new")}</h1>
      {p && <p className="mt-2 text-ink-soft">{p.sku} · <Link className={ui.link} href={`/p/${p.slug}`}>{t("openOnSite")}</Link></p>}
      <Notice sp={sp} />
      <form action={saveProductAction} className="mt-6 space-y-8">
        <input type="hidden" name="area" value={area.kind} />
        {p && <input type="hidden" name="id" value={p.id} />}

        <section className={`${ui.card} space-y-4`} aria-labelledby="s-main">
          <h2 id="s-main" className={ui.h2}>{t("secMain")}</h2>
          {pair("name", t("name"), p?.name, { required: true, max: 200 })}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <label className={ui.label}>{t("sku")}<input name="sku" required maxLength={60} defaultValue={p?.sku} className={ui.input} /></label>
            <label className={ui.label}>{t("slug")}<input name="slug" required maxLength={120} pattern="[a-z0-9]+(-[a-z0-9]+)*" defaultValue={p?.slug} className={ui.input} /><span className={ui.hint}>{t("slugHint")}</span></label>
            <label className={ui.label}>{t("status")}
              <select name="status" defaultValue={p?.status ?? "draft"} className={ui.select}>{PRODUCT_STATUSES.map((s) => <option key={s} value={s}>{t(`st_${s}`)}</option>)}</select>
              <span className={ui.hint}>{t("statusHint")}</span>
            </label>
            <label className={ui.label}>{t("category")}
              <select name="categoryId" required defaultValue={p?.categoryId ?? ""} className={ui.select}><option value="" disabled>{t("choose")}</option><CategoryOptions cats={opts.categories} locale={L} /></select>
            </label>
            <label className={ui.label}>{t("brand")}
              <select name="brandId" defaultValue={p?.brandId ?? ""} className={ui.select}><option value="">{tc("none")}</option>{opts.brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
            </label>
          </div>
        </section>

        <section className={`${ui.card} space-y-4`} aria-labelledby="s-price">
          <h2 id="s-price" className={ui.h2}>{t("secPrice")}</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-5">
            <label className={ui.label}>{t("priceField")}<input name="price" required inputMode="numeric" defaultValue={p?.priceUzs} className={ui.input} /><span className={ui.hint}>{t("priceHint")}</span></label>
            <label className={ui.label}>{t("unit")}<select name="unit" defaultValue={p?.unit ?? "pcs"} className={ui.select}>{UNITS.map((u) => <option key={u} value={u}>{tu(u)}</option>)}</select></label>
            <label className={ui.label}>{t("packSize")}<input name="packSize" inputMode="decimal" defaultValue={p?.packSize ?? ""} className={ui.input} /><span className={ui.hint}>{t("packSizeHint")}</span></label>
            <label className={ui.label}>{t("packUnit")}<select name="packUnit" defaultValue={p?.packUnit ?? ""} className={ui.select}><option value="">{tc("none")}</option>{UNITS.map((u) => <option key={u} value={u}>{tu(u)}</option>)}</select></label>
            <label className={ui.label}>{t("stock")}<input name="stock" required inputMode="numeric" defaultValue={p?.stock ?? 0} className={ui.input} /></label>
            <label className={ui.label}>{t("ikpu")}<input name="ikpu" maxLength={40} defaultValue={p?.ikpuCode ?? ""} className={ui.input} /><span className={ui.hint}>{t("ikpuHint")}</span></label>
            <label className={ui.label}>{t("packageCode")}<input name="packageCode" maxLength={40} defaultValue={p?.packageCode ?? ""} className={ui.input} /></label>
          </div>
        </section>

        <section className={`${ui.card} space-y-4`} aria-labelledby="s-text">
          <h2 id="s-text" className={ui.h2}>{t("secText")}</h2>
          {pair("desc", t("description"), p?.description, { area: true, rows: 5, max: 5000 })}
          {pair("usage", t("usage"), p?.usage, { area: true, rows: 3, max: 3000 })}
          {pair("specs", t("specs"), p ? { ru: specsText(p.specs.ru), uz: specsText(p.specs.uz) } : undefined, { area: true, rows: 6, max: 8000 })}
          <p className={ui.hint}>{t("specsHint")}</p>
        </section>

        <section className={`${ui.card} space-y-4`} aria-labelledby="s-photo">
          <h2 id="s-photo" className={ui.h2}>{t("secPhotos")}</h2>
          {data && data.images.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {data.images.map((im) => (
                <li key={im.id} className="relative size-20 overflow-hidden rounded-lg border border-grout bg-white">
                  <Image src={im.url} alt="" fill sizes="80px" className="object-contain p-1" />
                </li>
              ))}
            </ul>
          )}
          <label className={ui.label}>{t("imageUrls")}
            <textarea name="images" rows={3} defaultValue={data?.images.map((i) => i.url).join("\n") ?? ""} className={`${ui.input} font-mono text-sm`} />
            <span className={ui.hint}>{t("imageUrlsHint")}</span>
          </label>
          {uploads ? (
            <label className={ui.label}>{t("upload")}
              <input type="file" name="photos" multiple accept="image/webp,image/jpeg,image/png,image/avif" className="mt-1 block w-full max-w-full text-sm file:mr-3 file:rounded-full file:border file:border-grout file:bg-paper file:px-4 file:py-2 file:text-sm file:font-medium" />
              <span className={ui.hint}>{t("uploadHint")}</span>
            </label>
          ) : <p className="text-sm text-ink-soft">{t("uploadOff")}</p>}
        </section>

        <section className={`${ui.card} space-y-4`} aria-labelledby="s-col">
          <h2 id="s-col" className={ui.h2}>{t("secCollections")}</h2>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {opts.collections.map((c) => (
              <label key={c.id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="collections" value={c.id} defaultChecked={data?.collectionIds.includes(c.id)} className="size-4 accent-ink" />
                {tr(c.name, L)}
              </label>
            ))}
          </div>
        </section>

        <section className={`${ui.card} space-y-4`} aria-labelledby="s-vis">
          <h2 id="s-vis" className={ui.h2}>{t("secVisual")}</h2>
          <label className="flex items-center gap-2 text-sm font-medium">
            <input type="checkbox" name="visual" defaultChecked={Boolean(v)} className="size-4 accent-ink" />{t("visualOn")}
          </label>
          <fieldset><legend className="text-sm font-medium">{t("surfaces")}</legend>
            <div className="mt-1 flex flex-wrap gap-x-5 gap-y-2">
              {SURFACES.map((s) => (
                <label key={s} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="surfaces" value={s} defaultChecked={v?.surfaces.includes(s)} className="size-4 accent-ink" />{ts(s)}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            <label className={ui.label}>{t("tileW")}<input name="tileW" inputMode="numeric" defaultValue={v?.tileWmm ?? ""} className={ui.input} /></label>
            <label className={ui.label}>{t("tileH")}<input name="tileH" inputMode="numeric" defaultValue={v?.tileHmm ?? ""} className={ui.input} /></label>
            <label className={ui.label}>{t("joint")}<input name="joint" inputMode="numeric" defaultValue={v?.jointMm ?? ""} className={ui.input} /></label>
            <label className={ui.label}>{t("color")}<input type="color" name="colorHex" defaultValue={v?.colorHex ?? "#cccccc"} className="mt-1 block h-11 w-full rounded-lg border border-grout bg-paper" /></label>
            <label className={ui.label}>{t("gloss")}<input name="gloss" inputMode="decimal" defaultValue={v?.gloss ?? "0.2"} className={ui.input} /><span className={ui.hint}>0…1</span></label>
          </div>
        </section>

        <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center gap-3 border-t border-grout bg-paper/95 px-4 py-3 backdrop-blur">
          <SubmitButton>{p ? tc("save") : t("create")}</SubmitButton>
          <Link href={`${area.base}/products`} className={ui.btnGhost}>{tc("cancel")}</Link>
        </div>
      </form>
    </>
  );
}
