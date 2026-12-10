import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getUser, hasRole } from "@/lib/session";
import { dbReady } from "@/db";
import { cartCount } from "@/server/cart";
import { LangSwitch } from "./lang-switch";
import { SignOutButton } from "./sign-out-button";

export async function Header() {
  await dbReady();
  const [t, user, locale, count] = await Promise.all([getTranslations("nav"), getUser(), getLocale(), cartCount()]);
  return (
    <header className="border-b border-grout">
      <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-3 sm:gap-4">
        <Link href="/" className="mr-auto text-xl font-bold tracking-tight" aria-label="shop">
          shop
        </Link>
        <nav aria-label="main" className="flex items-center gap-0.5 text-sm sm:gap-2">
          <Link href="/catalog" className="rounded-md px-2.5 py-2 hover:bg-panel sm:px-3">{t("catalog")}</Link>
          <Link href="/room" className="hidden rounded-md px-3 py-2 hover:bg-panel md:block">{t("visualizer")}</Link>
          <Link href="/cart" aria-label={t("cartCount", { count })} className="flex items-center gap-1.5 rounded-md px-2.5 py-2 hover:bg-panel sm:px-3">
            <span className="hidden sm:inline">{t("cart")}</span>
            <svg aria-hidden viewBox="0 0 24 24" className="size-5 sm:hidden" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M3 4h2l2.4 11h11.2L21 7H6.2" /><circle cx="9.5" cy="19" r="1.5" /><circle cx="17" cy="19" r="1.5" /></svg>
            {count > 0 && <span className="min-w-5 rounded-full bg-tape px-1.5 text-center text-xs font-semibold leading-5 text-ink tabular-nums">{count}</span>}
          </Link>
          {user && hasRole(user.role, "seller") && (
            <Link href="/seller" className="hidden rounded-md px-3 py-2 hover:bg-panel md:block">{t("seller")}</Link>
          )}
          {user ? (
            <>
              <Link href="/account" aria-label={t("account")} className="flex rounded-md px-2.5 py-2 hover:bg-panel sm:px-3">
                <span className="hidden sm:inline">{t("account")}</span>
                <svg aria-hidden viewBox="0 0 24 24" className="size-5 sm:hidden" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="8" r="3.5" /><path d="M5 20c1.2-3.6 3.8-5.5 7-5.5s5.8 1.9 7 5.5" /></svg>
              </Link>
              <span className="hidden sm:block"><SignOutButton label={t("logout")} /></span>
            </>
          ) : (
            <Link href="/login" className="rounded-md bg-ink px-3 py-2 font-medium text-paper">{t("login")}</Link>
          )}
          <LangSwitch current={locale as "ru" | "uz"} label={t("language")} />
        </nav>
      </div>
    </header>
  );
}
