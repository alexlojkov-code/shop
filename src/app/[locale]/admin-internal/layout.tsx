import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { StaffShell } from "@/components/admin/shell";
import { adminPath, staffPage } from "@/server/staff";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/**
 * Скрытая админка. Открывается только по секретному пути ADMIN_PATH (см. src/proxy.ts)
 * и только для роли admin; всем остальным — обычная 404. Каждая страница проверяет права ещё раз.
 */
export default async function AdminLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await staffPage("admin");
  return <StaffShell area={{ kind: "admin", base: `/${adminPath()}` }}>{children}</StaffShell>;
}
