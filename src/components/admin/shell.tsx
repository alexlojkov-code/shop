import { getTranslations } from "next-intl/server";
import { NavLink } from "./nav-link";

export type StaffArea = { base: string; kind: "admin" | "seller" };

const ADMIN_NAV = [
  ["", "dashboard"], ["/orders", "orders"], ["/products", "products"], ["/import", "import"], ["/catalog", "catalog"],
  ["/users", "users"], ["/admins", "admins"], ["/visualizer", "visualizer"], ["/content", "content"],
  ["/payments", "payments"], ["/settings", "settings"], ["/audit", "audit"],
] as const;
const SELLER_NAV = [["", "dashboard"], ["/orders", "orders"], ["/products", "products"], ["/import", "import"]] as const;

/** Оболочка админки и кабинета продавца: меню сбоку (на телефоне — лента сверху) и содержимое. */
export async function StaffShell({ area, children }: { area: StaffArea; children: React.ReactNode }) {
  const t = await getTranslations("admin.nav");
  const items = area.kind === "admin" ? ADMIN_NAV : SELLER_NAV;
  return (
    <div className="mx-auto max-w-[90rem] px-4 pb-16 pt-6 sm:px-6 lg:grid lg:grid-cols-[13rem_1fr] lg:gap-10 lg:px-10">
      <nav aria-label={t(area.kind === "admin" ? "areaAdmin" : "areaSeller")} className="-mx-4 mb-6 overflow-x-auto px-4 lg:mx-0 lg:mb-0 lg:px-0">
        <p className="mb-2 hidden text-sm text-ink-soft lg:block">{t(area.kind === "admin" ? "areaAdmin" : "areaSeller")}</p>
        <ul className="flex gap-1 lg:sticky lg:top-6 lg:flex-col">
          {items.map(([href, key]) => (
            <li key={key}><NavLink href={`${area.base}${href}`} exact={href === ""}>{t(key)}</NavLink></li>
          ))}
        </ul>
      </nav>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
