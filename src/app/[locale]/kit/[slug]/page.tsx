import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { dbReady } from "@/db";
import { Link } from "@/i18n/navigation";
import { formatUzs, tr } from "@/lib/money";
import { formatUzPhone } from "@/lib/phone";
import { getUser } from "@/lib/session";
import { getKit, hasClaimedKit } from "@/server/kits";
import { Gallery } from "@/components/gallery";
import { KitClaimForm, KitToCart } from "@/components/kit-form";

type Props = { params: Promise<{ locale: "ru" | "uz"; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  await dbReady();
  const data = await getKit(slug);
  if (!data) return {};
  return { title: `${tr(data.kit.name, locale)} — Velanto`, alternates: { languages: { ru: `/ru/kit/${slug}`, uz: `/uz/kit/${slug}` } } };
}

export default async function KitPage({ params }: Props) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  await dbReady();
  const data = await getKit(slug);
  if (!data) notFound();
  const { kit, items, regular } = data;
  const [t, tq, user] = await Promise.all([getTranslations("kit"), getTranslations("unitQty"), getUser()]);
  const free = kit.priceUzs === 0;
  const claimed = user && free ? await hasClaimedKit(user.id, kit.id) : null;
  const name = tr(kit.name, locale);
  const old = kit.oldPriceUzs ?? regular;

  return (
    <div className="mx-auto max-w-[90rem] px-4 sm:px-6 lg:px-10 pb-16 pt-6">
      <nav aria-label="breadcrumbs" className="text-sm text-ink-soft">
        <Link href="/" className="hover:text-ink">{t("home")}</Link> / <span>{free ? t("promo") : t("kit")}</span>
      </nav>
      <div className="mt-4 grid gap-8 md:grid-cols-[1.1fr_1fr] md:gap-12">
        <figure className="md:sticky md:top-6 md:self-start">
          {kit.images.length > 0 && <Gallery images={kit.images} alt={name} />}
        </figure>
        <div>
          <p className="text-sm text-ink-soft">{free ? t("promo") : t("kit")}</p>
          <h1 className="mt-1 text-3xl font-extrabold leading-[1.02] tracking-[-0.035em] text-balance sm:text-5xl">{name}</h1>
          <p className="mt-5 flex flex-wrap items-baseline gap-x-3 tabular-nums">
            <span className="text-3xl font-semibold">{free ? t("free") : formatUzs(kit.priceUzs, locale)}</span>
            {old > kit.priceUzs && <s className="text-ink-soft">{formatUzs(old, locale)}</s>}
          </p>

          <h2 className="mt-6 font-semibold">{t("contents")}</h2>
          <ul className="mt-2 divide-y divide-grout border-y border-grout text-sm">
            {items.map((i) => (
              <li key={i.id} className="flex justify-between gap-4 py-2.5">
                <Link href={`/p/${i.slug}`} className="underline decoration-grout underline-offset-4 hover:decoration-ink [overflow-wrap:anywhere]">
                  {tr(i.name, locale)}
                </Link>
                <span className="shrink-0 text-ink-soft tabular-nums">{tq(i.sellUnit, { n: i.qty })}</span>
              </li>
            ))}
          </ul>

          {kit.description[locale] && (
            <div className="mt-6 max-w-[65ch] whitespace-pre-line leading-relaxed">{tr(kit.description, locale)}</div>
          )}

          <div className="mt-8 rounded-xl border border-grout bg-panel p-4">
            {!free ? (
              <KitToCart items={items.map((i) => ({ productId: i.id, qty: i.qty }))} />
            ) : claimed ? (
              <p>{t("claimed")} <Link href={`/account/orders/${claimed}`} className="font-medium underline underline-offset-4">{t("openOrder")}</Link></p>
            ) : !user ? (
              <p>{t("loginFirst")}{" "}
                <Link href={{ pathname: "/login", query: { next: `/kit/${kit.slug}` } }} className="font-medium underline underline-offset-4">{t("login")}</Link>
              </p>
            ) : (
              <>
                <h2 className="mb-3 text-lg font-semibold">{t("formTitle")}</h2>
                <KitClaimForm slug={kit.slug} defaultPhone={user.phone ? formatUzPhone(user.phone) : ""} />
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
