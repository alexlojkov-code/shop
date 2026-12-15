import { getWaste } from "@/server/site";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { dbReady } from "@/db";
import { Link } from "@/i18n/navigation";
import { formatUzs, tr } from "@/lib/money";
import { packSizeOf, sellPrice, sellUnit } from "@/lib/pricing";
import { categoryById, getProduct, productImages, similarProducts } from "@/server/catalog";
import { Gallery } from "@/components/gallery";
import { kitsWithProduct } from "@/server/kits";
import { BuyBox } from "@/components/buy-box";
import { ProductCard } from "@/components/product-card";
import { Swatch } from "@/components/swatch";

type Props = { params: Promise<{ locale: "ru" | "uz"; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  await dbReady();
  const row = await getProduct(slug);
  if (!row) return {};
  const name = tr(row.p.name, locale);
  return {
    title: `${name} — Velanto`,
    description: `${name}. ${formatUzs(row.p.priceUzs, locale)}`,
    alternates: { languages: { ru: `/ru/p/${slug}`, uz: `/uz/p/${slug}` } },
  };
}

export default async function ProductPage({ params }: Props) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  await dbReady();
  const row = await getProduct(slug);
  if (!row) notFound();
  const { p, visual, cat } = row;
  const [t, tu, tq, tc, tr3, similar, images, parent] = await Promise.all([
    getTranslations("product"), getTranslations("unit"), getTranslations("unitQty"), getTranslations("catalog"), getTranslations("room"),
    similarProducts(p.id, p.categoryId), productImages(p.id), cat.parentId ? categoryById(cat.parentId) : null,
  ]);
  const [kits, tk] = await Promise.all([kitsWithProduct(p.id), getTranslations("kit")]);
  const usage = tr(p.usage, locale);
  const specs = p.specs[locale] ?? [];
  const dec = (v: number) => String(v).replace(".", locale === "ru" ? "," : ".");
  const surfaces = visual?.surfaces ?? [];
  const name = tr(p.name, locale);
  const pack = packSizeOf(p);
  const sUnit = sellUnit(p);
  const sPrice = sellPrice(p);
  const description = tr(p.description, locale);

  return (
    <div className="mx-auto max-w-[90rem] px-4 sm:px-6 lg:px-10 pb-16 pt-6">
      <nav aria-label="breadcrumbs" className="text-sm text-ink-soft">
        <ol className="flex flex-wrap gap-x-2">
          <li><Link href="/catalog" className="hover:text-ink">{tc("title")}</Link> /</li>
          {parent && <li><Link href={{ pathname: "/catalog", query: { cat: parent.slug } }} className="hover:text-ink">{tr(parent.name, locale)}</Link> /</li>}
          <li><Link href={{ pathname: "/catalog", query: { cat: cat.slug } }} className="hover:text-ink">{tr(cat.name, locale)}</Link></li>
        </ol>
      </nav>

      <div className="mt-4 grid gap-8 md:grid-cols-[1.1fr_1fr] md:gap-12">
        <figure className="md:sticky md:top-6 md:self-start">
          {images.length > 0 ? (
            <Gallery images={images.map((x) => x.url)} alt={name} />
          ) : (
          <Swatch v={{ color: visual?.colorHex ?? null, tileW: visual?.tileWmm, tileH: visual?.tileHmm }}
            className="aspect-[4/3] w-full rounded-xl md:aspect-square" spanMm={visual?.tileWmm && visual.tileWmm > 1500 ? 4000 : 1200} />
          )}
          {visual?.tileWmm && visual.tileHmm && (
            <figcaption className="mt-2 text-sm text-ink-soft">{t("tile", { w: visual.tileWmm, h: visual.tileHmm })}</figcaption>
          )}
        </figure>

        <div>
          {row.brand && <p className="text-sm text-ink-soft">{row.brand}{row.brandCountry ? `, ${row.brandCountry}` : ""}</p>}
          <h1 className="mt-1 text-3xl font-extrabold leading-[1.02] tracking-[-0.035em] text-balance [overflow-wrap:anywhere] sm:text-5xl">{name}</h1>
          <p className="mt-2 text-sm text-ink-soft">{t("sku")}: <span className="tabular-nums">{p.sku}</span></p>

          <p className="mt-5 text-3xl font-semibold tabular-nums">
            {formatUzs(p.priceUzs, locale)} <span className="text-base font-normal text-ink-soft">{tc("perUnit", { unit: tu(p.unit) })}</span>
          </p>
          {p.unit === "m2" && pack && (
            <p className="mt-1 text-sm text-ink-soft">{t("pack", { size: String(pack).replace(".", locale === "ru" ? "," : "."), price: formatUzs(sPrice, locale) })}</p>
          )}
          {p.packUnit && pack && (
            <p className="mt-1 text-sm text-ink-soft">{t("packing", { size: dec(pack), unit: tu(p.packUnit) })}</p>
          )}
          {!p.packUnit && p.unit !== "m2" && pack && (
            <p className="mt-1 text-sm text-ink-soft">{t("volume", { size: String(pack).replace(".", ","), unit: cat.slug === "paint" ? tu("l") : tu("kg") })}</p>
          )}
          <p className={`mt-3 text-sm ${p.stock > 0 ? "" : "text-danger"}`}>
            {p.stock > 0 ? t("inStock", { amount: tq(sUnit, { n: p.stock }) }) : t("outOfStock")}
          </p>

          {kits.map((k) => (
            <p key={k.slug} className="mt-3 rounded-lg border-l-4 border-tape bg-panel p-3 text-sm">
              <Link href={`/kit/${k.slug}`} className="font-medium underline underline-offset-4">{tk("inKit", { name: tr(k.name, locale) })}</Link>
              {k.priceUzs === 0 && <> — {tk("free").toLowerCase()}</>}
            </p>
          ))}

          <div className="mt-6">
            <BuyBox productId={p.id} category={cat.slug} name={name} priceUzs={p.priceUzs} unit={p.unit}
              packSize={p.packSize} sellUnit={sUnit} sellPrice={sPrice} stock={p.stock} waste={(await getWaste())[cat.slug]} />
          </div>

          {surfaces.some((x) => x === "floor" || x === "wall" || x === "ceiling") ? (
            <Link href={{ pathname: "/room", query: { product: p.slug } }}
              className="mt-6 inline-flex items-center gap-2 rounded-lg border border-ink px-4 py-2.5 font-medium hover:bg-panel">
              {tr3("tryOn")}
            </Link>
          ) : surfaces.some((x) => x === "facade" || x === "roof" || x === "plinth") ? (
            <p className="mt-6 text-sm text-ink-soft">{tr3("houseSoon")}</p>
          ) : null}
          {description && (
            <section className="mt-8">
              <h2 className="font-semibold">{t("about")}</h2>
              <div className="mt-2 max-w-[65ch] whitespace-pre-line leading-relaxed">{description}</div>
            </section>
          )}
          {usage && (
            <section className="mt-6">
              <h2 className="font-semibold">{t("usage")}</h2>
              <div className="mt-2 max-w-[65ch] whitespace-pre-line leading-relaxed">{usage}</div>
            </section>
          )}
          {specs.length > 0 && (
            <section className="mt-6">
              <h2 className="font-semibold">{t("specs")}</h2>
              <dl className="mt-2 divide-y divide-grout border-y border-grout text-sm">
                {specs.map(([k, v], i) => (
                  <div key={i} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4 py-2">
                    <dt className="text-ink-soft [overflow-wrap:anywhere]">{k}</dt>
                    <dd className="[overflow-wrap:anywhere]">{v}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
          {p.isDemo && <p className="mt-6 text-xs text-ink-soft">{t("demo")}</p>}
        </div>
      </div>

      {similar.length > 0 && (
        <section className="mt-16" aria-labelledby="similar">
          <h2 id="similar" className="text-xl font-semibold">{t("similar")}</h2>
          <ul className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-grout bg-grout md:grid-cols-4">
            {similar.map((s) => <ProductCard key={s.id} p={s} locale={locale} />)}
          </ul>
        </section>
      )}
    </div>
  );
}
