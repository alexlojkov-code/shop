import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { formatUzs } from "@/lib/money";
import { dashboardData } from "@/server/admin/dashboard";
import { ORDER_STATUSES } from "@/server/admin/orders";
import type { StaffArea } from "../shell";
import { ui } from "../ui";

export async function DashboardPage({ area }: { area: StaffArea }) {
  const [t, ts, f, locale, d] = await Promise.all([
    getTranslations("admin.dashboard"), getTranslations("order.statuses"), getFormatter(), getLocale(), dashboardData(),
  ]);
  const L = locale as "ru" | "uz";
  const stat = (label: string, value: string, sub?: string) => (
    <div className={ui.card}>
      <p className="text-sm text-ink-soft">{label}</p>
      <p className="mt-1 text-2xl font-extrabold tabular-nums tracking-[-0.02em]">{value}</p>
      {sub && <p className="mt-0.5 text-sm text-ink-soft tabular-nums">{sub}</p>}
    </div>
  );
  const problems = [
    ["noPhoto", d.problems.noPhoto], ["noStock", d.problems.noStock], ["noUz", d.problems.noUz], ["hidden", d.problems.hidden],
  ] as const;
  return (
    <>
      <h1 className={ui.h1}>{t("title")}</h1>
      <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {stat(t("today"), t("ordersN", { n: d.today.orders }), formatUzs(d.today.revenue, L))}
        {stat(t("week"), t("ordersN", { n: d.week.orders }), formatUzs(d.week.revenue, L))}
      </div>
      <p className="mt-2 text-sm text-ink-soft">{t("revenueNote")}</p>

      <h2 className={`${ui.h2} mt-10`}>{t("byStatus")}</h2>
      <ul className="mt-3 flex flex-wrap gap-2">
        {ORDER_STATUSES.map((st) => (
          <li key={st}>
            <Link href={`${area.base}/orders?status=${st}`} className={ui.btnGhost}>
              {ts(st)} <span className="ml-2 tabular-nums text-ink-soft">{d.byStatus[st] ?? 0}</span>
            </Link>
          </li>
        ))}
      </ul>

      <h2 className={`${ui.h2} mt-10`}>{t("latest")}</h2>
      {d.latest.length === 0 ? <p className="mt-3 text-ink-soft">{t("noOrders")}</p> : (
        <ul className="mt-3 border-t-2 border-ink">
          {d.latest.map((o) => (
            <li key={o.id} className="border-b border-grout">
              <Link href={`${area.base}/orders/${o.id}`} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 py-3 hover:bg-ink/[0.03]">
                <span className="font-semibold tabular-nums">№{o.id}</span>
                <span className="min-w-0 flex-1 truncate">{o.buyer ?? "—"}</span>
                <span className="text-sm text-ink-soft">{ts(o.status)}</span>
                <span className="tabular-nums">{formatUzs(o.total, L)}</span>
                <span className="text-sm text-ink-soft">{f.dateTime(o.createdAt, { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Tashkent" })}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <h2 className={`${ui.h2} mt-10`}>{t("problems")}</h2>
      <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {problems.map(([k, n]) => (
          <li key={k}>
            <Link href={`${area.base}/products?flag=${k}`} className={`${ui.card} block hover:border-ink`}>
              <p className="text-sm text-ink-soft">{t(`p_${k}`)}</p>
              <p className="mt-1 text-2xl font-extrabold tabular-nums">{n}</p>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
