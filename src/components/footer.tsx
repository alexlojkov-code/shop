import { getLocale, getTranslations } from "next-intl/server";
import { getPublishedPages, getSiteSettings } from "@/server/site";
import { tr } from "@/lib/money";
import { Link } from "@/i18n/navigation";
import { Logo } from "./logo";

export async function Footer() {
  const [t, n, locale, site, pages] = await Promise.all([getTranslations("footer"), getTranslations("nav"), getLocale(), getSiteSettings(), getPublishedPages()]);
  const L = locale as "ru" | "uz";
  const link = "w-fit hover:underline hover:decoration-tape hover:underline-offset-4";
  const phoneText = (p: string) => p.replace(/^\+998(\d{2})(\d{3})(\d{2})(\d{2})$/, "+998 $1 $2 $3 $4");
  const tg = site.telegram.replace(/^@/, "");
  const ig = site.instagram.replace(/^@/, "");
  return (
    <footer className="mt-16 border-t border-grout bg-[#111] text-[#f2f2ee] [&_:focus-visible]:outline-[#f2f2ee]">
      <div className="mx-auto max-w-[90rem] px-4 pb-8 pt-14 sm:px-6 lg:px-10">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <Logo className="block text-[2.1rem] sm:text-[2.6rem]" />
            <p className="mt-4 max-w-[36ch] text-[#f2f2ee]/70">{t("about")}</p>
          </div>
          <nav aria-label={t("menu")} className="flex flex-col gap-2 text-lg">
            <Link href="/catalog" className="w-fit hover:underline hover:decoration-tape hover:underline-offset-4">{n("catalog")}</Link>
            <Link href="/room" className="w-fit hover:underline hover:decoration-tape hover:underline-offset-4">{n("visualizer")}</Link>
            <Link href="/cart" className="w-fit hover:underline hover:decoration-tape hover:underline-offset-4">{n("cart")}</Link>
            <Link href="/account" className="w-fit hover:underline hover:decoration-tape hover:underline-offset-4">{n("account")}</Link>
            {pages.map((pg) => <Link key={pg.slug} href={`/info/${pg.slug}`} className={`${link} text-base text-[#f2f2ee]/80`}>{tr(pg.title, L)}</Link>)}
          </nav>
          <div className="text-lg">
            <p className="text-sm text-[#f2f2ee]/60">{t("contacts")}</p>
            {[site.phone, site.phone2].filter(Boolean).map((ph) => <a key={ph} href={`tel:${ph.replace(/[^+\d]/g, "")}`} className={`mt-2 block tabular-nums ${link}`}>{phoneText(ph)}</a>)}
            <p className="mt-1 text-[#f2f2ee]/70">{tr(site.hours, L) || t("hours")}</p>
            {tr(site.address, L) && <p className="mt-1 max-w-[32ch] text-base text-[#f2f2ee]/70">{tr(site.address, L)}</p>}
            {site.email && <a href={`mailto:${site.email}`} className={`mt-2 block text-base [overflow-wrap:anywhere] ${link}`}>{site.email}</a>}
            <div className="mt-2 flex gap-4 text-base">
              {tg && <a href={`https://t.me/${tg}`} rel="noopener" className={link}>Telegram</a>}
              {ig && <a href={`https://instagram.com/${ig}`} rel="noopener" className={link}>Instagram</a>}
            </div>
          </div>
        </div>
        <div aria-hidden className="ruler mt-12 text-[#f2f2ee]/30" />
        <div className="mt-4 flex flex-wrap justify-between gap-2 text-sm text-[#f2f2ee]/60">
          <span>{t("rights")}</span>
          <span>© {new Date().getFullYear()} Velanto</span>
        </div>
      </div>
    </footer>
  );
}
