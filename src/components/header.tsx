import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getUser, hasRole } from "@/lib/session";
import { dbReady } from "@/db";
import { cartCount } from "@/server/cart";
import { LangSwitch } from "./lang-switch";
import { Logo } from "./logo";
import { SignOutButton } from "./sign-out-button";

const item = "rounded-full px-2 py-2 sm:px-3 transition-colors duration-150 hover:bg-ink/5";

export async function Header() {
  await dbReady();
  const [t, user, locale, count] = await Promise.all([getTranslations("nav"), getUser(), getLocale(), cartCount()]);
  return (
    <header className="relative z-20">
      <div className="mx-auto flex max-w-[90rem] items-center gap-1 px-4 py-4 sm:gap-4 sm:px-6 lg:px-10">
        <Link href="/" className="mr-auto shrink-0 py-1 text-[1.1rem] sm:text-[1.4rem]" aria-label="Velanto">
          <Logo className="block" />
        </Link>
        <nav aria-label="main" className="flex items-center gap-0.5 text-sm font-medium sm:gap-1">
          <Link href="/catalog" aria-label={t("catalog")} className={`flex ${item}`}>
            <span className="hidden min-[360px]:inline">{t("catalog")}</span>
            <svg aria-hidden viewBox="0 0 24 24" className="size-5 min-[360px]:hidden" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="4" y="4" width="6.5" height="6.5" rx="1" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="1" /><rect x="4" y="13.5" width="6.5" height="6.5" rx="1" /><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1" /></svg>
          </Link>
          <Link href="/room" className={`hidden md:block ${item}`}>{t("visualizer")}</Link>
          <Link href="/cart" aria-label={t("cartCount", { count })} className={`flex items-center gap-1.5 ${item}`}>
            <span className="hidden sm:inline">{t("cart")}</span>
            <svg aria-hidden viewBox="0 0 24 24" className="size-5 sm:hidden" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M3 4h2l2.4 11h11.2L21 7H6.2" /><circle cx="9.5" cy="19" r="1.5" /><circle cx="17" cy="19" r="1.5" /></svg>
            {count > 0 && <span className="min-w-5 rounded-full bg-tape px-1.5 text-center text-xs font-bold leading-5 text-[#111] tabular-nums">{count}</span>}
          </Link>
          {user && hasRole(user.role, "seller") && (
            <Link href="/seller" className={`hidden md:block ${item}`}>{t("seller")}</Link>
          )}
          {user ? (
            <>
              <Link href="/account" aria-label={t("account")} className={`flex ${item}`}>
                <span className="hidden sm:inline">{t("account")}</span>
                <svg aria-hidden viewBox="0 0 24 24" className="size-5 sm:hidden" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="8" r="3.5" /><path d="M5 20c1.2-3.6 3.8-5.5 7-5.5s5.8 1.9 7 5.5" /></svg>
              </Link>
              <span className="hidden sm:block"><SignOutButton label={t("logout")} /></span>
            </>
          ) : (
            <Link href="/login" className="rounded-full bg-ink px-4 py-2 font-semibold text-paper transition-transform duration-150 ease-out active:scale-[0.97]">{t("login")}</Link>
          )}
          <LangSwitch current={locale as "ru" | "uz"} label={t("language")} />
        </nav>
      </div>
    </header>
  );
}
