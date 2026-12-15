import { and, desc, eq, sql } from "drizzle-orm";
import { getFormatter, getTranslations } from "next-intl/server";
import { db, dbReady, schema as s } from "@/db";
import { Notice } from "../notice";
import { Pager } from "../pager";
import type { StaffArea } from "../shell";
import { ui } from "../ui";

type SP = Record<string, string | string[] | undefined>;
const PAGE = 50;
const ENTITIES = ["order", "product", "category", "brand", "collection", "kit", "user", "admin", "template", "page", "texts", "payment", "settings"];

export async function AuditPage({ area, sp }: { area: StaffArea; sp: SP }) {
  const entityRaw = typeof sp.entity === "string" ? sp.entity : undefined;
  const entity = entityRaw && ENTITIES.includes(entityRaw) ? entityRaw : undefined;
  const page = Math.min(Math.max(Number(sp.page) || 1, 1), 1000);
  await dbReady();
  const cond = entity ? and(eq(s.auditLog.entity, entity)) : undefined;
  const [t, tc, f, rows, [{ n }]] = await Promise.all([
    getTranslations("admin.audit"), getTranslations("admin.common"), getFormatter(),
    db.select({ id: s.auditLog.id, action: s.auditLog.action, entity: s.auditLog.entity, entityId: s.auditLog.entityId, diff: s.auditLog.diff, createdAt: s.auditLog.createdAt, who: s.user.email })
      .from(s.auditLog).leftJoin(s.user, eq(s.user.id, s.auditLog.userId)).where(cond).orderBy(desc(s.auditLog.id)).limit(PAGE).offset((page - 1) * PAGE),
    db.select({ n: sql<number>`count(*)::int` }).from(s.auditLog).where(cond),
  ]);
  return (
    <>
      <h1 className={ui.h1}>{t("title")}</h1>
      <p className={ui.lead}>{t("intro")}</p>
      <Notice sp={sp} />
      <form method="get" className="mt-6 flex flex-wrap items-end gap-3">
        <label className={ui.label}>{t("entity")}
          <select name="entity" defaultValue={entity ?? ""} className={ui.select}><option value="">{tc("all")}</option>{ENTITIES.map((e) => <option key={e} value={e}>{t(`e_${e}`)}</option>)}</select>
        </label>
        <button className={ui.btn}>{tc("apply")}</button>
      </form>
      <p className="mt-4 text-sm text-ink-soft">{tc("found", { n })}</p>
      {rows.length === 0 ? <p className="mt-4 text-ink-soft">{t("empty")}</p> : (
        <ul className="mt-3 border-t-2 border-ink text-sm">
          {rows.map((r) => (
            <li key={r.id} className="border-b border-grout py-2.5">
              <details>
                <summary className="flex cursor-pointer flex-wrap gap-x-4 gap-y-1">
                  <span className="tabular-nums text-ink-soft">{f.dateTime(r.createdAt, { dateStyle: "short", timeStyle: "medium", timeZone: "Asia/Tashkent" })}</span>
                  <span className="font-medium">{t.has(`e_${r.entity}`) ? t(`e_${r.entity}`) : r.entity}{r.entityId ? ` #${r.entityId}` : ""}</span>
                  <span>{t.has(`a_${r.action}`) ? t(`a_${r.action}`) : r.action}</span>
                  <span className="ml-auto text-ink-soft [overflow-wrap:anywhere]">{r.who ?? t("system")}</span>
                </summary>
                {r.diff != null && <pre className="mt-2 max-h-80 overflow-auto rounded-lg bg-panel p-3 text-xs whitespace-pre-wrap [overflow-wrap:anywhere]">{JSON.stringify(r.diff, null, 2)}</pre>}
              </details>
            </li>
          ))}
        </ul>
      )}
      <Pager path={`${area.base}/audit`} params={{ entity }} page={page} pages={Math.max(1, Math.ceil(n / PAGE))} />
    </>
  );
}
