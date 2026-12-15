import "server-only";
import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { adminPath, requireStaff, type StaffLevel } from "@/server/staff";

/**
 * Откуда пришла форма: админка или кабинет продавца. Поле area подделать можно,
 * поэтому для админки всегда требуем роль admin — иначе продавец узнал бы секретный адрес.
 */
export async function actionArea(form: FormData, need: StaffLevel) {
  const kind = form.get("area") === "admin" ? "admin" as const : "seller" as const;
  const user = await requireStaff(kind === "admin" ? "admin" : need);
  return { user, kind, base: kind === "admin" ? `/${adminPath()}` : "/seller" };
}

/** Вернуться на страницу с сообщением (redirect вызывать вне try/catch). */
export async function go(href: string, q?: Record<string, string | number | undefined>): Promise<never> {
  const locale = (await getLocale()) as "ru" | "uz";
  const qs = q ? new URLSearchParams(Object.entries(q).filter(([, v]) => v != null && v !== "").map(([k, v]) => [k, String(v)])).toString() : "";
  // Параметры ставим до якоря: /catalog?ok=saved#brands.
  const [path, hash] = href.split("#");
  const full = qs ? `${path}${path.includes("?") ? "&" : "?"}${qs}` : path;
  redirect({ href: hash ? `${full}#${hash}` : full, locale });
  throw new Error("unreachable");
}

export const int = (v: FormDataEntryValue | null, min = 0, max = 2_000_000_000) => {
  const n = Number(String(v ?? "").replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) && Number.isInteger(n) && n >= min && n <= max ? n : null;
};
export const str = (v: FormDataEntryValue | null, max = 500) => String(v ?? "").trim().slice(0, max);
