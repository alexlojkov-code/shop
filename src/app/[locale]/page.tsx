import { asc, eq, inArray, sql } from "drizzle-orm";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { db, dbReady, schema as s } from "@/db";
import { tr } from "@/lib/money";
import Image from "next/image";
import { HeroDemo, type Swatch } from "@/components/hero-demo";
import { listCollections } from "@/server/catalog";
import { activeKits } from "@/server/kits";
import { Link } from "@/i18n/navigation";

/** По `perCategory` образцов из каждой категории, в порядке slugs. */
async function loadSwatches(slugs: string[], locale: "ru" | "uz", perCategory: number): Promise<Swatch[]> {
  const rows = await db
    .select({ id: s.products.id, cat: s.categories.slug, name: s.products.name, color: s.productVisual.colorHex, tileW: s.productVisual.tileWmm, tileH: s.productVisual.tileHmm, joint: s.productVisual.jointMm })
    .from(s.products)
    .innerJoin(s.productVisual, eq(s.productVisual.productId, s.products.id))
    .innerJoin(s.categories, eq(s.categories.id, s.products.categoryId))
    .where(inArray(s.categories.slug, slugs))
    .orderBy(asc(s.products.id));
  return slugs.flatMap((slug) =>
    rows.filter((r) => r.cat === slug).slice(0, perCategory).map((r) => ({ id: r.id, color: r.color, tileW: r.tileW, tileH: r.tileH, joint: r.joint, name: tr(r.name, locale) })),
  );
}

export default async function Home({ params }: { params: Promise<{ locale: "ru" | "uz" }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await dbReady();
  const t = await getTranslations("home");

  const [floors, walls, cats, hero, cols, kits] = await Promise.all([
    loadSwatches(["porcelain", "laminate"], locale, 5),
    loadSwatches(["paint", "wallpaper", "tile"], locale, 4),
    // Только разделы верхнего уровня; товары подкатегорий считаются в разделе.
    db.select({
      slug: s.categories.slug, name: s.categories.name,
      count: sql<number>`(select count(*)::int from products p join categories c on c.id = p.category_id
        where p.status = 'active' and (c.id = "categories"."id" or c.parent_id = "categories"."id"))`,
      color: sql<string | null>`(select min(v.color_hex) from product_visual v join products p on p.id = v.product_id where p.category_id = "categories"."id")`,
      image: sql<string | null>`(select pi.url from product_images pi join products p on p.id = pi.product_id join categories c on c.id = p.category_id
        where c.id = "categories"."id" or c.parent_id = "categories"."id" order by p.id, pi.sort limit 1)`,
    })
      .from(s.categories)
      .where(sql`${s.categories.parentId} is null`)
      .orderBy(asc(s.categories.sort)),
    db.select().from(s.contentBlocks).where(inArray(s.contentBlocks.key, ["home.hero.title", "home.hero.text"])),
    listCollections(), activeKits(),
  ]);
  const block = (k: string) => tr(hero.find((b) => b.key === k)?.value, locale);

  return (
    <>
      <section className="mx-auto grid max-w-6xl gap-x-12 gap-y-8 px-4 pb-16 pt-10 md:grid-cols-[1fr_1.05fr] md:pt-16">
        <div className="md:self-end">
          <p className="text-sm text-ink-soft">{t("eyebrow")}</p>
          <h1 className="mt-4 text-[clamp(2.25rem,5.5vw,4rem)] font-bold leading-[1.02] tracking-[-0.035em] text-balance">
            {block("home.hero.title")}
          </h1>
          <p className="mt-5 max-w-[52ch] text-lg leading-relaxed text-ink-soft">{block("home.hero.text")}</p>
        </div>

        <div className="md:col-start-2 md:row-span-2 md:row-start-1 md:self-center">
          <HeroDemo floors={floors} walls={walls}
            labels={{ floor: t("floor"), walls: t("walls"), caption: t("demoCaption"), mm: t("mm") }} />
          <p className="mt-3 text-sm text-ink-soft">{t("demoCaption")}</p>
        </div>

        <div className="md:self-start">
          <div className="grid gap-3 sm:grid-cols-2">
            <EntryCard title={t("roomTitle")} text={t("roomText")} href="/room" cta={t("start")} />
            <EntryCard title={t("houseTitle")} text={t("houseText")} soon={t("soon")} />
          </div>
          <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-soft" aria-label={t("modes")}>
            <li>{t("mode2d")}</li><li>{t("mode3d")}</li><li>{t("modeTop")}</li>
          </ul>
        </div>
      </section>

      {cols.length > 0 && (
        <section aria-labelledby="by-task" className="border-t border-grout">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 lg:grid-cols-[1fr_22rem]">
            <div>
              <h2 id="by-task" className="text-2xl font-semibold tracking-tight">{t("byTask")}</h2>
              <p className="mt-2 max-w-[60ch] text-ink-soft">{t("byTaskText")}</p>
              <ul className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-grout bg-grout sm:grid-cols-3">
                {cols.filter((c) => c.count > 0).map((c) => (
                  <li key={c.slug} className="bg-panel">
                    <Link href={{ pathname: "/catalog", query: { col: c.slug } }} className="block h-full p-4 hover:bg-paper focus-visible:-outline-offset-4">
                      <span className="block font-medium leading-snug [overflow-wrap:anywhere]">{tr(c.name, locale)}</span>
                      <span className="text-sm text-ink-soft">{t("productsCount", { count: c.count })}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            {kits.map((k) => (
              <Link key={k.slug} href={`/kit/${k.slug}`} className="group flex flex-col overflow-hidden rounded-xl border border-ink bg-panel hover:bg-paper">
                {k.images[0] && (
                  <span className="relative block aspect-[4/3] bg-white">
                    <Image src={k.images[0]} alt="" fill sizes="(min-width: 1024px) 22rem, 100vw" className="object-contain p-4" />
                  </span>
                )}
                <span className="flex flex-1 flex-col gap-1 p-4">
                  <span className="text-sm text-ink-soft">{k.priceUzs === 0 ? t("kitFree") : t("kit")}</span>
                  <span className="text-lg font-semibold leading-snug">{tr(k.name, locale)}</span>
                  <span className="mt-auto pt-2 text-sm font-medium underline decoration-tape decoration-2 underline-offset-4">{t("kitCta")}</span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section id="categories" className="scroll-mt-4 border-t border-grout">
        <div className="mx-auto max-w-6xl px-4 py-12">
          <h2 className="text-2xl font-semibold tracking-tight">{t("categories")}</h2>
          <ul className="mt-6 grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-grout bg-grout sm:grid-cols-2 lg:grid-cols-3">
            {cats.map((c) => (
              <li key={c.slug} className="bg-panel">
                <Link href={{ pathname: "/catalog", query: { cat: c.slug } }} className="flex items-center gap-4 p-4 hover:bg-paper focus-visible:-outline-offset-4">
                {c.image ? (
                  <span aria-hidden className="relative size-12 shrink-0 overflow-hidden rounded-md border border-black/10 bg-white">
                    <Image src={c.image} alt="" fill sizes="48px" className="object-contain p-0.5" />
                  </span>
                ) : (
                  <span aria-hidden className="size-12 shrink-0 rounded-md border border-black/10" style={{ background: c.color ?? "var(--grout)" }} />
                )}
                <span className="min-w-0">
                  <span className="block truncate font-medium">{tr(c.name, locale)}</span>
                  <span className="text-sm text-ink-soft">{t("productsCount", { count: c.count })}</span>
                </span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-4 flex flex-wrap justify-between gap-3 text-sm text-ink-soft">
            <span>{t("demoNote")}</span>
            <Link href="/catalog" className="font-medium text-ink underline underline-offset-4">{t("allCatalog")}</Link>
          </p>
        </div>
      </section>
    </>
  );
}

function EntryCard({ title, text, soon, href, cta }: { title: string; text: string; soon?: string; href?: "/room"; cta?: string }) {
  if (href) {
    return (
      <Link href={href} className="block rounded-xl border border-ink bg-panel p-4 transition-colors hover:bg-paper">
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="mt-1 text-sm leading-relaxed text-ink-soft">{text}</p>
        <p className="mt-3 text-sm font-medium underline decoration-tape decoration-2 underline-offset-4">{cta}</p>
      </Link>
    );
  }
  return (
    <div className="rounded-xl border border-grout bg-panel p-4">
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mt-1 text-sm leading-relaxed text-ink-soft">{text}</p>
      <p className="mt-3 text-xs text-ink-soft">{soon}</p>
    </div>
  );
}
