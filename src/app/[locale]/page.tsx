import { asc, sql } from "drizzle-orm";
import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { db, dbReady, schema as s } from "@/db";
import { formatUzs, tr } from "@/lib/money";
import { Link } from "@/i18n/navigation";
import { listCollections } from "@/server/catalog";
import { activeKits } from "@/server/kits";
import { SmoothScroll } from "@/components/smooth-scroll";
import { HomeMotion } from "@/components/home/motion";
import { PlasterReveal } from "@/components/home/plaster-reveal";
import { LazyVideo } from "@/components/home/lazy-video";
import { CategoryIcon } from "@/components/category-icon";

const VIDEO = { desktop: "/video/hero-1080.mp4", mobile: "/video/hero-720.mp4", poster: "/video/hero-poster.webp", still: "/video/hero-final.webp" };

const shell = "mx-auto max-w-[90rem] px-4 sm:px-6 lg:px-10";

export default async function Home({ params }: { params: Promise<{ locale: "ru" | "uz" }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await dbReady();
  const t = await getTranslations("home");

  const [cats, cols, kits] = await Promise.all([
    // Только разделы верхнего уровня; товары подкатегорий считаются в разделе.
    db.select({
      slug: s.categories.slug, name: s.categories.name,
      count: sql<number>`(select count(*)::int from products p join categories c on c.id = p.category_id
        where p.status = 'active' and (c.id = "categories"."id" or c.parent_id = "categories"."id"))`,
      color: sql<string | null>`(select v.color_hex from product_visual v join products p on p.id = v.product_id where p.category_id = "categories"."id" order by p.id limit 1)`,
      image: sql<string | null>`(select pi.url from product_images pi join products p on p.id = pi.product_id join categories c on c.id = p.category_id
        where c.id = "categories"."id" or c.parent_id = "categories"."id" order by p.id, pi.sort limit 1)`,
    })
      .from(s.categories)
      .where(sql`${s.categories.parentId} is null`)
      .orderBy(asc(s.categories.sort)),
    listCollections(), activeKits(),
  ]);
  const tasks = cols.filter((c) => c.count > 0);
  const kit = kits[0];
  const marks = Array.from({ length: 13 }, (_, i) => i * 1000);

  return (
    <>
      <SmoothScroll />
      <HomeMotion />

      {/* 1. Первый экран: типографика, поиск, линейка */}
      <section className={`${shell} flex min-h-[calc(100svh-4.5rem)] flex-col pb-6`}>
        <h1 className="hero-title mt-[4vh] text-[clamp(3.6rem,15vw,13.5rem)] font-extrabold leading-[0.86] tracking-[-0.055em] md:mt-[6vh]">
          <span className="hero-line"><span>{t("heroL1")}</span></span>
          <span className="hero-line"><span>{t("heroL2")}<span className="hero-dot text-tape">.</span></span></span>
        </h1>

        <div className="mt-auto grid grid-cols-1 gap-8 pt-10 md:grid-cols-[1fr_1.25fr] md:items-end md:gap-14">
          <p className="hero-fade max-w-[44ch] text-lg leading-relaxed text-ink-soft">{t("heroText")}</p>
          <div className="hero-fade">
            <form action={`/${locale}/catalog`} role="search" className="flex items-center gap-3 border-b-[3px] border-ink pb-2 focus-within:border-tape">
              <label htmlFor="hero-q" className="sr-only">{t("searchLabel")}</label>
              <input id="hero-q" name="q" type="search" autoComplete="off" placeholder={t("searchPlaceholder")}
                className="min-w-0 flex-1 bg-transparent py-2 text-xl font-medium outline-none placeholder:text-ink-soft/70 sm:text-2xl" />
              <button className="shrink-0 rounded-full bg-tape px-5 py-3 font-bold text-[#111] transition-transform duration-150 ease-out active:scale-[0.97]">
                {t("searchBtn")}
              </button>
            </form>
            <nav aria-label={t("byTask")} className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[0.95rem] font-semibold">
              {tasks.slice(0, 5).map((c) => (
                <Link key={c.slug} href={{ pathname: "/catalog", query: { col: c.slug } }}
                  className="underline decoration-grout decoration-2 underline-offset-[6px] transition-colors hover:decoration-tape">
                  {tr(c.name, locale)}
                </Link>
              ))}
            </nav>
          </div>
        </div>

        <div aria-hidden className="mt-10 text-ink/40">
          <div className="hidden justify-between text-[11px] tabular-nums sm:flex">
            {marks.map((m) => <span key={m}>{m}</span>)}<span>{t("mm")}</span>
          </div>
          <div className="hero-ruler ruler mt-1" />
        </div>
      </section>

      {/* 2. Видео: на скролле раскрывается на весь экран */}
      <section data-video-section className="relative md:h-[175svh]">
        <div className="md:sticky md:top-0 md:h-svh">
          <div data-video-frame className="relative h-[78svh] overflow-hidden bg-[#8d8a84] md:h-full">
            <LazyVideo {...VIDEO} />
            <PlasterReveal />
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
            <div data-video-copy className="absolute inset-x-0 bottom-0 mx-auto max-w-[90rem] px-4 pb-10 text-white sm:px-6 md:px-[8vw] md:pb-[10vh]">
              <h2 className="max-w-[14ch] text-[clamp(2.5rem,7vw,6.5rem)] font-extrabold leading-[0.92] tracking-[-0.045em] text-balance">{t("videoTitle")}</h2>
              <p className="mt-5 max-w-[48ch] text-lg text-white/85">{t("videoText")}</p>
              <Link href="/room" className="mt-7 inline-block rounded-full bg-white px-6 py-3.5 font-bold text-[#111] transition-transform duration-150 ease-out active:scale-[0.97]">
                {t("start")}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Подборки по задачам: горизонтальная лента */}
      {tasks.length > 0 && (
        <section data-collections aria-labelledby="by-task" className="overflow-hidden py-16 lg:flex lg:h-svh lg:flex-col lg:justify-center lg:py-0">
          <div className={`${shell} w-full`}>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h2 id="by-task" className="text-[clamp(2.25rem,5vw,4.5rem)] font-extrabold leading-none tracking-[-0.045em]">{t("byTask")}</h2>
              <p className="max-w-[40ch] text-ink-soft">{t("byTaskText")}</p>
            </div>
          </div>
          <ul data-track className="mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-4 [scrollbar-width:none] sm:px-6 lg:snap-none lg:overflow-visible lg:px-10">
            {tasks.map((c, i) => (
              <li key={c.slug} className="w-[78vw] shrink-0 snap-start sm:w-[22rem]">
                <Link href={{ pathname: "/catalog", query: { col: c.slug } }}
                  className="group flex h-full flex-col overflow-hidden rounded-2xl bg-panel transition-shadow duration-200 hover:shadow-[0_0_0_2px_var(--ink)]">
                  <span className="relative block aspect-[4/3] bg-white">
                    {c.image && <Image src={c.image} alt="" fill sizes="(min-width: 640px) 22rem, 78vw" className="object-contain p-6 transition-transform duration-300 ease-out group-hover:scale-[1.04]" />}
                    <span className="absolute left-4 top-3 text-sm font-semibold tabular-nums text-ink-soft">{String(i + 1).padStart(2, "0")} / {String(tasks.length).padStart(2, "0")}</span>
                  </span>
                  <span className="flex flex-1 items-end justify-between gap-3 p-5">
                    <span className="text-2xl font-bold leading-tight tracking-tight [overflow-wrap:anywhere]">{tr(c.name, locale)}</span>
                    <span className="shrink-0 text-sm text-ink-soft">{t("productsCount", { count: c.count })}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 4. Акция: комплект */}
      {kit && (
        <section className={`${shell} py-10`}>
          <Link href={`/kit/${kit.slug}`} data-reveal
            className="group grid grid-cols-1 overflow-hidden rounded-3xl bg-tape text-[#111] md:grid-cols-[1.2fr_1fr]">
            <span className="flex flex-col justify-between gap-8 p-7 sm:p-10">
              <span className="text-sm font-bold">{kit.priceUzs === 0 ? t("kitFree") : t("kit")}</span>
              <span className="text-[clamp(2rem,4.5vw,3.75rem)] font-extrabold leading-[0.95] tracking-[-0.04em] text-balance [overflow-wrap:anywhere]">{tr(kit.name, locale)}</span>
              <span className="flex flex-wrap items-center gap-4">
                <span className="rounded-full bg-[#111] px-6 py-3.5 font-bold text-white transition-transform duration-150 ease-out group-active:scale-[0.97]">{t("kitCta")}</span>
                {kit.oldPriceUzs ? <s className="font-semibold tabular-nums opacity-70">{formatUzs(kit.oldPriceUzs, locale)}</s> : null}
              </span>
            </span>
            {kit.images[0] && (
              <span className="relative block min-h-72 bg-white/15">
                <Image src={kit.images[0]} alt="" fill sizes="(min-width: 768px) 40vw, 100vw" className="object-contain p-6 transition-transform duration-500 ease-out group-hover:scale-[1.03]" />
              </span>
            )}
          </Link>
        </section>
      )}

      {/* 5. Разделы каталога */}
      <section id="categories" aria-labelledby="cats" className={`${shell} scroll-mt-4 py-14`}>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 id="cats" className="text-[clamp(2.25rem,5vw,4.5rem)] font-extrabold leading-none tracking-[-0.045em]">{t("categories")}</h2>
          <Link href="/catalog" className="font-semibold underline decoration-tape decoration-2 underline-offset-[6px]">{t("allCatalog")}</Link>
        </div>
        <ul className="mt-10 grid border-t-2 border-ink md:grid-cols-2 md:gap-x-10">
          {cats.map((c) => (
            <li key={c.slug} data-reveal className="border-b border-grout">
              <Link href={{ pathname: "/catalog", query: { cat: c.slug } }}
                className="group flex items-center gap-5 py-4 focus-visible:-outline-offset-4">
                <span aria-hidden className="relative size-16 shrink-0 overflow-hidden rounded-xl bg-white">
                  {c.image
                    ? <Image src={c.image} alt="" fill sizes="64px" className="object-contain p-1.5" />
                    : <CategoryIcon slug={c.slug} color={c.color} />}
                </span>
                <span className="min-w-0 flex-1 text-xl font-bold leading-tight tracking-tight transition-transform duration-200 ease-out group-hover:translate-x-1 sm:text-2xl">
                  {tr(c.name, locale)}
                </span>
                <span className="shrink-0 text-sm tabular-nums text-ink-soft">{c.count}</span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-6 text-sm text-ink-soft">{t("demoNote")}</p>
      </section>
    </>
  );
}
