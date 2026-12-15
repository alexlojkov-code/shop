import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { formatUzs, tr } from "@/lib/money";
import { MODES, paymentsOverview } from "@/server/admin/payments";
import { savePaymentAction } from "@/app/actions/admin/site";
import { Link } from "@/i18n/navigation";
import { Notice } from "../notice";
import { SubmitButton } from "../submit-button";
import type { StaffArea } from "../shell";
import { ui } from "../ui";

type SP = Record<string, string | string[] | undefined>;

export async function PaymentsPage({ area, sp }: { area: StaffArea; sp: SP }) {
  const [t, tc, f, locale, data] = await Promise.all([getTranslations("admin.payments"), getTranslations("admin.common"), getFormatter(), getLocale(), paymentsOverview()]);
  const L = locale as "ru" | "uz";
  const date = (d: Date) => f.dateTime(d, { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Tashkent" });
  return (
    <>
      <h1 className={ui.h1}>{t("title")}</h1>
      <p className={ui.lead}>{t("intro")}</p>
      <Notice sp={sp} />
      <ul className="mt-6 space-y-3">
        {data.methods.map((m) => {
          const ready = m.keys.every((k) => k.set);
          return (
            <li key={m.provider} className={ui.card}>
              <form action={savePaymentAction} className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_12rem_6rem_auto] sm:items-end">
                <input type="hidden" name="provider" value={m.provider} />
                <div>
                  <p className="font-semibold">{tr(m.title, L)}</p>
                  <p className="mt-1 text-xs text-ink-soft">
                    {ready ? t("keysSet") : t("keysMissing")}{" "}
                    {m.keys.map((k) => <code key={k.name} className={`mr-2 ${k.set ? "" : "text-danger"}`}>{k.name}{k.set ? " ✓" : " ✗"}</code>)}
                  </p>
                </div>
                <label className={ui.label}>{t("mode")}
                  <select name="mode" defaultValue={m.mode} className={ui.select}>
                    {MODES.map((x) => <option key={x} value={x} disabled={(x === "live" || x === "sandbox") && !ready}>{t(`m_${x}`)}</option>)}
                  </select>
                </label>
                <label className={ui.label}>{t("sort")}<input name="sort" inputMode="numeric" defaultValue={m.sort} className={ui.input} /></label>
                <SubmitButton>{tc("save")}</SubmitButton>
              </form>
            </li>
          );
        })}
      </ul>
      <p className={`${ui.hint} mt-3`}>{t("modesHint")}</p>

      <section aria-labelledby="h-pay" className="mt-12">
        <h2 id="h-pay" className={ui.h2}>{t("history")}</h2>
        {data.payments.length === 0 ? <p className="mt-2 text-ink-soft">{t("noPayments")}</p> : (
          <div className="mt-3 overflow-x-auto">
            <table className={ui.table}>
              <thead><tr><th className={ui.th}>{t("when")}</th><th className={ui.th}>{t("order")}</th><th className={ui.th}>{t("provider")}</th><th className={`${ui.th} text-right`}>{t("amount")}</th><th className={ui.th}>{t("status")}</th></tr></thead>
              <tbody>{data.payments.map((p) => (
                <tr key={p.id}>
                  <td className={ui.td}>{date(p.createdAt)}</td>
                  <td className={ui.td}><Link className={ui.link} href={`${area.base}/orders/${p.orderId}`}>№{p.orderId}</Link></td>
                  <td className={ui.td}>{p.provider} · {t(`m_${p.mode}`)}</td>
                  <td className={`${ui.td} text-right tabular-nums`}>{formatUzs(p.amount, L)}</td>
                  <td className={ui.td}>{p.status}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </section>
      <section aria-labelledby="h-wh" className="mt-12">
        <h2 id="h-wh" className={ui.h2}>{t("webhooks")}</h2>
        <p className={ui.hint}>{t("webhooksHint")}</p>
        {data.webhooks.length === 0 ? <p className="mt-2 text-ink-soft">{t("noWebhooks")}</p> : (
          <ul className="mt-3 border-t-2 border-ink text-sm">
            {data.webhooks.map((w) => <li key={w.id} className="flex flex-wrap gap-x-4 border-b border-grout py-2"><span className="text-ink-soft">{date(w.receivedAt)}</span><span>{w.provider}</span><code className="[overflow-wrap:anywhere]">{w.externalId}</code></li>)}
          </ul>
        )}
      </section>
    </>
  );
}
