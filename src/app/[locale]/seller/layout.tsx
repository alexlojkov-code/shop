import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { StaffShell } from "@/components/admin/shell";
import { redirect } from "@/i18n/navigation";
import { getUser } from "@/lib/session";
import { staffPage } from "@/server/staff";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** Кабинет продавца (менеджера): заказы, товары, остатки, импорт. Без контента, пользователей и настроек. */
export default async function SellerLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  if (!(await getUser())) redirect({ href: "/login?next=/seller", locale: locale as "ru" | "uz" });
  await staffPage("seller");
  return <StaffShell area={{ kind: "seller", base: "/seller" }}>{children}</StaffShell>;
}
