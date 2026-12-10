import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getUser, hasRole } from "@/lib/session";
import { LangSwitch } from "./lang-switch";
import { SignOutButton } from "./sign-out-button";

export async function Header() {
  const [t, user, locale] = await Promise.all([getTranslations("nav"), getUser(), getLocale()]);
  return (
    <header className="border-b border-grout">
      <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3">
        <Link href="/" className="mr-auto text-xl font-bold tracking-tight" aria-label="shop">
          shop
        </Link>
        <nav aria-label="main" className="flex items-center gap-1 text-sm sm:gap-2">
          <Link href={{ pathname: "/", hash: "categories" }} className="hidden rounded-md px-3 py-2 hover:bg-panel sm:block">{t("catalog")}</Link>
          {user && hasRole(user.role, "seller") && (
            <Link href="/seller" className="hidden rounded-md px-3 py-2 hover:bg-panel md:block">{t("seller")}</Link>
          )}
          {user ? (
            <>
              <Link href="/account" className="rounded-md px-3 py-2 hover:bg-panel">{t("account")}</Link>
              <SignOutButton label={t("logout")} />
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
