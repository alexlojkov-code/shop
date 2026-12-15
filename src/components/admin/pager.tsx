import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { ui } from "./ui";

/** Постраничная навигация: сохраняет текущие фильтры в адресе. */
export async function Pager({ path, params, page, pages }: { path: string; params: Record<string, string | undefined>; page: number; pages: number }) {
  if (pages <= 1) return null;
  const t = await getTranslations("admin.common");
  const href = (p: number) => {
    const q = new URLSearchParams(Object.entries({ ...params, page: p > 1 ? String(p) : undefined }).filter(([, v]) => v) as [string, string][]);
    const s = q.toString();
    return s ? `${path}?${s}` : path;
  };
  return (
    <nav aria-label={t("pages")} className="mt-6 flex items-center gap-3 text-sm">
      {page > 1 && <Link className={ui.btnGhost} href={href(page - 1)}>{t("prev")}</Link>}
      <span className="text-ink-soft">{t("pageOf", { page, pages })}</span>
      {page < pages && <Link className={ui.btnGhost} href={href(page + 1)}>{t("next")}</Link>}
    </nav>
  );
}
