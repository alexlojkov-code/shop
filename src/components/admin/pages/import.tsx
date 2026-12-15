import { getFormatter, getTranslations } from "next-intl/server";
import { recentImports } from "@/server/admin/import";
import { ImportForm } from "../import-form";
import type { StaffArea } from "../shell";
import { ui } from "../ui";

export async function ImportPage({ area }: { area: StaffArea }) {
  const [t, f, list] = await Promise.all([getTranslations("admin.import"), getFormatter(), recentImports()]);
  return (
    <>
      <h1 className={ui.h1}>{t("title")}</h1>
      <p className={ui.lead}>{t("intro")}</p>
      <ImportForm area={area.kind} />
      <h2 className={`${ui.h2} mt-10`}>{t("history")}</h2>
      {list.length === 0 ? <p className="mt-2 text-ink-soft">{t("noHistory")}</p> : (
        <ul className="mt-3 border-t-2 border-ink text-sm">
          {list.map((i) => {
            const st = i.stats as { update?: number; create?: number } | null;
            return (
              <li key={i.id} className="flex flex-wrap gap-x-4 border-b border-grout py-2.5">
                <span className="text-ink-soft">{f.dateTime(i.createdAt, { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Tashkent" })}</span>
                <span className="min-w-0 flex-1 truncate font-medium">{i.fileName}</span>
                <span>{i.status === "done" ? t("histDone", { update: st?.update ?? 0, create: st?.create ?? 0 }) : t("histFailed")}</span>
                <span className="text-ink-soft">{i.who ?? ""}</span>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
