import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { dbReady } from "@/db";
import { Link } from "@/i18n/navigation";
import { formatUzs, tr } from "@/lib/money";
import { packSizeOf, sellPrice, sellUnit } from "@/lib/pricing";
import { getProduct, similarProducts } from "@/server/catalog";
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
    title: `${name} — shop`,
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
  const [t, tu, tq, tc, similar] = await Promise.all([
    getTranslations("product"), getTranslations("unit"), getTranslations("unitQty"), getTranslations("catalog"),
    similarProducts(p.id, p.categoryId),
  ]);
  const name = tr(p.name, locale);
  const pack = packSizeOf(p);
  const sUnit = sellUnit(p);
  const sPrice = sellPrice(p);
  const description = tr(p.description, locale);

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 pt-6">
      <nav aria-label="breadcrumbs" className="text-sm text-ink-soft">
        <ol className="flex flex-wrap gap-x-2">
          <li><Link href="/catalog" className="hover:text-ink">{tc("title")}</Link> /</li>
          <li><Link href={{ pathname: "/catalog", query: { cat: cat.slug } }} className="hover:text-ink">{tr(cat.name, locale)}</Link></li>
        </ol>
      </nav>

      <div className="mt-4 grid gap-8 md:grid-cols-[1.1fr_1fr] md:gap-12">
        <figure className="md:sticky md:top-6 md:self-start">
          <Swatch v={{ color: visual?.colorHex ?? null, tileW: visual?.tileWmm, tileH: visual?.tileHmm }}
            className="aspect-[4/3] w-full rounded-xl md:aspect-square" spanMm={visual?.tileWmm && visual.tileWmm > 1500 ? 4000 : 1200} />
          {visual?.tileWmm && visual.tileHmm && (
            <figcaption className="mt-2 text-sm text-ink-soft">{t("tile", { w: visual.tileWmm, h: visual.tileHmm })}</figcaption>
          )}
        </figure>

        <div>
          {row.brand && <p className="text-sm text-ink-soft">{row.brand}{row.brandCountry ? `, ${row.brandCountry}` : ""}</p>}
          <h1 className="mt-1 text-2xl font-semibold leading-tight tracking-tight text-balance [overflow-wrap:anywhere] sm:text-3xl">{name}</h1>
          <p className="mt-2 text-sm text-ink-soft">{t("sku")}: <span className="tabular-nums">{p.sku}</span></p>

          <p className="mt-5 text-3xl font-semibold tabular-nums">
            {formatUzs(p.priceUzs, locale)} <span className="text-base font-normal text-ink-soft">{tc("perUnit", { unit: tu(p.unit) })}</span>
          </p>
          {p.unit === "m2" && pack && (
            <p className="mt-1 text-sm text-ink-soft">{t("pack", { size: String(pack).replace(".", locale === "ru" ? "," : "."), price: formatUzs(sPrice, locale) })}</p>
          )}
          {p.unit !== "m2" && pack && (
            <p className="mt-1 text-sm text-ink-soft">{t("volume", { size: String(pack).replace(".", ","), unit: cat.slug === "paint" ? tu("l") : tu("kg") })}</p>
          )}
          <p className={`mt-3 text-sm ${p.stock > 0 ? "" : "text-danger"}`}>
            {p.stock > 0 ? t("inStock", { amount: tq(sUnit, { n: p.stock }) }) : t("outOfStock")}
          </p>

          <div className="mt-6">
            <BuyBox productId={p.id} category={cat.slug} name={name} priceUzs={p.priceUzs} unit={p.unit}
              packSize={p.packSize} sellUnit={sUnit} sellPrice={sPrice} stock={p.stock} />
          </div>

          {visual && visual.surfaces.some((x) => x === "floor" || x === "wall" || x === "ceiling") ? (
            <Link href={{ pathname: "/room", query: { product: p.slug } }}
              className="mt-6 inline-flex items-center gap-2 rounded-lg border border-ink px-4 py-2.5 font-medium hover:bg-panel">
              {(await getTranslations("room"))("tryOn")}
            </Link>
          ) : (
            <p className="mt-6 text-sm text-ink-soft">{(await getTranslations("room"))("houseSoon")}</p>
          )}
          {description && <div className="mt-6 max-w-[65ch] whitespace-pre-line leading-relaxed">{description}</div>}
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
