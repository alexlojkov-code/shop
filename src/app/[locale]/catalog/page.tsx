import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { dbReady } from "@/db";
import { Link } from "@/i18n/navigation";
import { tr } from "@/lib/money";
import { listBrands, listCategories, listCollections, listProducts, parseCatalogQuery, SORTS, type CatalogQuery } from "@/server/catalog";
import { ProductCard } from "@/components/product-card";

type Props = {
  params: Promise<{ locale: "ru" | "uz" }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const [{ locale }, sp] = await Promise.all([params, searchParams]);
  const t = await getTranslations({ locale, namespace: "catalog" });
  await dbReady();
  const q = parseCatalogQuery(sp);
  const cat = q.cat ? (await listCategories()).find((c) => c.slug === q.cat) : undefined;
  const col = q.col ? (await listCollections()).find((c) => c.slug === q.col) : undefined;
  const name = cat ?? col;
  return { title: name ? `${tr(name.name, locale)} — Velanto` : `${t("title")} — Velanto` };
}

/** Ссылка на каталог с изменёнными параметрами (страница сбрасывается). */
function href(q: CatalogQuery, patch: Partial<CatalogQuery>) {
  const n = { ...q, page: 1, ...patch };
  const query: Record<string, string | string[]> = {};
  if (n.cat) query.cat = n.cat;
  if (n.col) query.col = n.col;
  if (n.q) query.q = n.q;
  if (n.brands.length) query.brand = n.brands.map(String);
  if (n.min != null) query.min = String(n.min);
  if (n.max != null) query.max = String(n.max);
  if (n.inStock) query.stock = "1";
  if (n.sort !== "popular") query.sort = n.sort;
  if (n.page > 1) query.page = String(n.page);
  return { pathname: "/catalog" as const, query };
}

export default async function Catalog({ params, searchParams }: Props) {
  const [{ locale }, sp] = await Promise.all([params, searchParams]);
  setRequestLocale(locale);
  await dbReady();
  const q = parseCatalogQuery(sp);
  const [t, cats, brands, result, cols] = await Promise.all([
    getTranslations("catalog"), listCategories(), listBrands(q.cat), listProducts(q), listCollections(),
  ]);
  const col = cols.find((c) => c.slug === q.col);
  const current = cats.find((c) => c.slug === q.cat);
  // Раздел, в котором мы сейчас: сама категория или родитель подкатегории.
  const section = current?.parentId ? cats.find((c) => c.id === current.parentId) : current;
  const sub = section ? cats.filter((c) => c.parentId === section.id && c.count > 0) : [];
  const pill = "block whitespace-nowrap rounded-full border border-grout px-4 py-2 text-sm aria-[current=page]:border-ink aria-[current=page]:bg-ink aria-[current=page]:text-paper";
  const hasFilters = q.brands.length > 0 || q.min != null || q.max != null || q.inStock || !!q.q;
  const field = "mt-1 block w-full rounded-lg border border-grout bg-paper px-3 py-2.5 text-base outline-none focus-visible:border-ink";

  const filters = (
    <form action={`/${locale}/catalog`} method="get" className="space-y-6" role="search" aria-label={t("filters")}>
      {q.cat && <input type="hidden" name="cat" value={q.cat} />}
      {q.col && <input type="hidden" name="col" value={q.col} />}
      {q.sort !== "popular" && <input type="hidden" name="sort" value={q.sort} />}
      <label className="block text-sm font-medium">
        {t("search")}
        <input name="q" type="search" defaultValue={q.q} maxLength={80} placeholder={t("searchPlaceholder")}
          enterKeyHint="search" className={field} />
      </label>
      {brands.length > 0 && (
        <fieldset>
          <legend className="text-sm font-medium">{t("brand")}</legend>
          <div className="mt-2 space-y-1">
            {brands.map((b) => (
              <label key={b.id} className="flex cursor-pointer items-center gap-3 py-1 text-sm">
                <input type="checkbox" name="brand" value={b.id} defaultChecked={q.brands.includes(b.id)} className="size-4 accent-ink" />
                <span className="[overflow-wrap:anywhere]">{b.name}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <fieldset>
        <legend className="text-sm font-medium">{t("price")}</legend>
        <div className="mt-1 grid grid-cols-2 gap-2">
          <label className="text-xs text-ink-soft">{t("from")}
            <input name="min" inputMode="numeric" pattern="[0-9 ]*" defaultValue={q.min ?? ""} className={field} autoComplete="off" />
          </label>
          <label className="text-xs text-ink-soft">{t("to")}
            <input name="max" inputMode="numeric" pattern="[0-9 ]*" defaultValue={q.max ?? ""} className={field} autoComplete="off" />
          </label>
        </div>
      </fieldset>
      <label className="flex cursor-pointer items-center gap-3 text-sm">
        <input type="checkbox" name="stock" value="1" defaultChecked={q.inStock} className="size-4 accent-ink" />
        {t("inStock")}
      </label>
      <div className="flex flex-wrap items-center gap-4">
        <button className="rounded-full bg-ink px-5 py-2.5 font-medium text-paper active:scale-[0.98]">{t("apply")}</button>
        {hasFilters && <Link href={href(q, { brands: [], min: undefined, max: undefined, inStock: false, q: undefined })} className="text-sm underline underline-offset-4">{t("reset")}</Link>}
      </div>
    </form>
  );

  return (
    <div className="mx-auto max-w-[90rem] px-4 sm:px-6 lg:px-10 pb-16 pt-8">
      <h1 className="text-[clamp(2.25rem,5vw,4rem)] font-extrabold leading-none tracking-[-0.045em]">
        {current ? tr(current.name, locale) : col ? tr(col.name, locale) : t("title")}
      </h1>
      {current && col && <p className="mt-1 text-ink-soft">{t("inCollection", { name: tr(col.name, locale) })}</p>}

      {cols.length > 0 && (
        <nav aria-label={t("byTask")} className="-mx-4 mt-4 overflow-x-auto px-4 [scrollbar-width:none]">
          <ul className="flex w-max items-center gap-x-4 gap-y-1 pb-1 text-sm">
            <li className="text-ink-soft">{t("byTask")}:</li>
            {cols.filter((c) => c.count > 0).map((c) => (
              <li key={c.slug}>
                <Link href={href(q, { col: q.col === c.slug ? undefined : c.slug })} aria-current={q.col === c.slug ? "true" : undefined}
                  className="whitespace-nowrap py-1 underline decoration-grout underline-offset-4 hover:decoration-ink aria-[current=true]:font-medium aria-[current=true]:decoration-tape aria-[current=true]:decoration-2">
                  {tr(c.name, locale)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}

      <nav aria-label={t("category")} className="-mx-4 mt-5 overflow-x-auto px-4 [scrollbar-width:none]">
        <ul className="flex w-max gap-2 pb-1">
          <li>
            <Link href={href(q, { cat: undefined, brands: [] })} aria-current={!q.cat ? "page" : undefined}
              className="block rounded-full border border-grout px-4 py-2 text-sm aria-[current=page]:border-ink aria-[current=page]:bg-ink aria-[current=page]:text-paper">
              {t("all")}
            </Link>
          </li>
          {cats.filter((c) => c.count > 0 && !c.parentId).map((c) => (
            <li key={c.slug}>
              <Link href={href(q, { cat: c.slug, brands: [] })} aria-current={q.cat === c.slug || section?.slug === c.slug ? "page" : undefined}
                className={pill}>
                {tr(c.name, locale)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {sub.length > 0 && section && (
        <nav aria-label={tr(section.name, locale)} className="-mx-4 mt-2 overflow-x-auto px-4 [scrollbar-width:none]">
          <ul className="flex w-max gap-2 pb-1">
            {sub.map((c) => (
              <li key={c.slug}>
                <Link href={href(q, { cat: c.slug, brands: [] })} aria-current={q.cat === c.slug ? "page" : undefined}
                  className="block whitespace-nowrap rounded-full px-3 py-1.5 text-sm text-ink-soft hover:text-ink aria-[current=page]:bg-panel aria-[current=page]:font-medium aria-[current=page]:text-ink">
                  {tr(c.name, locale)} <span className="tabular-nums opacity-70">{c.count}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-[15rem_1fr]">
        <aside>
          <details className="rounded-xl border border-grout bg-panel p-4 lg:hidden" open={hasFilters}>
            <summary className="cursor-pointer font-medium">{t("filters")}</summary>
            <div className="mt-4">{filters}</div>
          </details>
          <div className="hidden lg:block">{filters}</div>
        </aside>

        <section aria-labelledby="results">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p id="results" className="text-sm text-ink-soft" aria-live="polite">{t("found", { count: result.total })}</p>
            <nav aria-label={t("sort")} className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
              {SORTS.map((s) => (
                <Link key={s} href={href(q, { sort: s })} aria-current={q.sort === s ? "true" : undefined}
                  className="py-1 text-ink-soft hover:text-ink aria-[current=true]:font-medium aria-[current=true]:text-ink aria-[current=true]:underline aria-[current=true]:decoration-tape aria-[current=true]:decoration-2 aria-[current=true]:underline-offset-4">
                  {t(`sort_${s}`)}
                </Link>
              ))}
            </nav>
          </div>

          {result.items.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-grout p-8">
              <h2 className="text-lg font-semibold">{t("emptyTitle")}</h2>
              <p className="mt-2 text-ink-soft">{t("emptyText")}</p>
              <Link href="/catalog" className="mt-4 inline-block underline underline-offset-4">{t("reset")}</Link>
            </div>
          ) : (
            <ul className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-grout bg-grout md:grid-cols-3">
              {result.items.map((p) => <ProductCard key={p.id} p={p} locale={locale} />)}
            </ul>
          )}

          {result.pages > 1 && (
            <nav aria-label={t("pageOf", { page: q.page, pages: result.pages })} className="mt-6 flex items-center justify-between gap-4 text-sm">
              {q.page > 1 ? <Link href={href(q, { page: q.page - 1 })} className="rounded-lg border border-grout px-4 py-2">{t("prev")}</Link> : <span />}
              <span className="text-ink-soft">{t("pageOf", { page: Math.min(q.page, result.pages), pages: result.pages })}</span>
              {q.page < result.pages ? <Link href={href(q, { page: q.page + 1 })} className="rounded-lg border border-grout px-4 py-2">{t("next")}</Link> : <span />}
            </nav>
          )}
        </section>
      </div>
    </div>
  );
}
