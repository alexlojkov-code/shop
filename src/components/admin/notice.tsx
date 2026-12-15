import { getTranslations } from "next-intl/server";
import { ui } from "./ui";

/** Сообщение после действия: ?ok=код или ?err=код в адресе (формы работают без JavaScript). */
export async function Notice({ sp }: { sp: Record<string, string | string[] | undefined> }) {
  const t = await getTranslations("admin.notice");
  const ok = typeof sp.ok === "string" ? sp.ok : undefined;
  const err = typeof sp.err === "string" ? sp.err : undefined;
  const known = (k: string) => t.has(k);
  if (err) return <p role="alert" className={`${ui.err} sticky top-3 z-10 mt-4 bg-paper shadow-sm`}>{known(`err_${err}`) ? t(`err_${err}`) : t("err_generic")}</p>;
  if (ok) return <p role="status" className={`${ui.ok} sticky top-3 z-10 mt-4 shadow-sm`}>{known(`ok_${ok}`) ? t(`ok_${ok}`) : t("ok_saved")}</p>;
  return null;
}
