import { getFormatter, getTranslations } from "next-intl/server";
import { listUsers, ROLES } from "@/server/admin/catalog";
import { userAction } from "@/app/actions/admin/site";
import { Link } from "@/i18n/navigation";
import { ConfirmButton } from "../confirm-button";
import { Notice } from "../notice";
import { Pager } from "../pager";
import type { StaffArea } from "../shell";
import { ui } from "../ui";

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export async function UsersPage({ area, sp, meId }: { area: StaffArea; sp: SP; meId: string }) {
  const q = one(sp.q)?.trim().slice(0, 80) || undefined;
  const roleRaw = one(sp.role);
  const role = roleRaw && (ROLES as readonly string[]).includes(roleRaw) ? roleRaw : undefined;
  const blocked = one(sp.blocked) === "1";
  const page = Math.min(Math.max(Number(one(sp.page)) || 1, 1), 1000);
  const [t, tc, f, data] = await Promise.all([getTranslations("admin.users"), getTranslations("admin.common"), getFormatter(), listUsers({ q, role, blocked, page })]);
  const params = { q, role, blocked: blocked ? "1" : undefined };
  const hereQs = new URLSearchParams(Object.entries({ ...params, page: page > 1 ? String(page) : undefined }).filter(([, v]) => v) as [string, string][]).toString();
  const here = `${area.base}/users${hereQs ? `?${hereQs}` : ""}`;
  const op = (id: string, value: string, label: string, confirm?: string) => (
    <form action={userAction}>
      <input type="hidden" name="id" value={id} /><input type="hidden" name="op" value={value} /><input type="hidden" name="back" value={here} />
      {confirm ? <ConfirmButton question={confirm}>{label}</ConfirmButton> : <button className={ui.btnGhost}>{label}</button>}
    </form>
  );
  return (
    <>
      <h1 className={ui.h1}>{t("title")}</h1>
      <p className={ui.lead}>{t("intro")} <Link className={ui.link} href={`${area.base}/admins`}>{t("adminsLink")}</Link></p>
      <Notice sp={sp} />
      <form method="get" role="search" className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-[2fr_1fr_auto_auto] sm:items-end">
        <label className={ui.label}>{t("search")}<input name="q" defaultValue={q} placeholder={t("searchPh")} className={ui.input} /></label>
        <label className={ui.label}>{t("role")}
          <select name="role" defaultValue={role ?? ""} className={ui.select}><option value="">{tc("all")}</option>{ROLES.map((r) => <option key={r} value={r}>{t(`r_${r}`)}</option>)}</select>
        </label>
        <label className="flex items-center gap-2 pb-3 text-sm"><input type="checkbox" name="blocked" value="1" defaultChecked={blocked} className="size-4 accent-ink" />{t("onlyBlocked")}</label>
        <div className="flex gap-2"><button className={ui.btn}>{tc("apply")}</button>{(q || role || blocked) && <Link href={`${area.base}/users`} className={ui.btnGhost}>{tc("reset")}</Link>}</div>
      </form>
      <p className="mt-4 text-sm text-ink-soft">{tc("found", { n: data.total })}</p>
      {data.rows.length === 0 ? <p className="mt-4 text-ink-soft">{t("empty")}</p> : (
        <ul className="mt-3 border-t-2 border-ink">
          {data.rows.map((u) => (
            <li key={u.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-grout py-3">
              <div className="min-w-0 flex-1 basis-64">
                <p className="font-medium [overflow-wrap:anywhere]">{u.name || "—"} {u.id === meId && <span className="text-sm font-normal text-ink-soft">({t("you")})</span>}</p>
                <p className="text-sm text-ink-soft [overflow-wrap:anywhere]">{u.email}{u.phone ? ` · ${u.phone}` : ""}</p>
                <p className="text-xs text-ink-soft">{t("since", { date: f.dateTime(u.createdAt, { dateStyle: "medium", timeZone: "Asia/Tashkent" }) })} · {t("ordersN", { n: u.orders })}</p>
              </div>
              <span className={`text-sm font-semibold ${u.blocked ? "text-danger" : ""}`}>{u.blocked ? t("blocked") : t(`r_${u.role}`)}</span>
              {u.id !== meId && u.role !== "admin" && (
                <div className="flex flex-wrap gap-2">
                  {u.role === "buyer" ? op(u.id, "seller", t("makeSeller")) : op(u.id, "buyer", t("makeBuyer"))}
                  {u.blocked ? op(u.id, "unblock", t("unblock")) : op(u.id, "block", t("block"), t("confirmBlock", { email: u.email }))}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <Pager path={`${area.base}/users`} params={params} page={page} pages={data.pages} />
    </>
  );
}
