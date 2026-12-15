import "server-only";
import { setRequestLocale } from "next-intl/server";
import type { StaffArea } from "@/components/admin/shell";
import { adminPath, staffPage, type StaffLevel } from "@/server/staff";

export type PageProps<P = object> = { params: Promise<{ locale: string } & P>; searchParams: Promise<Record<string, string | string[] | undefined>> };

/** Общая подготовка страницы персонала: язык, права, адрес раздела. */
export async function prepare(kind: "admin" | "seller", need: StaffLevel, params: Promise<{ locale: string }>) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await staffPage(kind === "admin" ? "admin" : need);
  const area: StaffArea = { kind, base: kind === "admin" ? `/${adminPath()}` : "/seller" };
  return { user, area };
}
