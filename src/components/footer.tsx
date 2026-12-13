import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Logo } from "./logo";

export async function Footer() {
  const [t, n] = await Promise.all([getTranslations("footer"), getTranslations("nav")]);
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
          </nav>
          <div className="text-lg">
            <p className="text-sm text-[#f2f2ee]/60">{t("contacts")}</p>
            <a href="tel:+998992072020" className="mt-2 block w-fit tabular-nums hover:underline hover:decoration-tape hover:underline-offset-4">+998 99 207 20 20</a>
            <p className="mt-1 text-[#f2f2ee]/70">{t("hours")}</p>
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
