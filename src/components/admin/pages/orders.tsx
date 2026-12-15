import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { formatUzs, tr } from "@/lib/money";
import { ORDER_STATUSES, NEXT_STATUS, getOrderAdmin, listOrdersAdmin, type OrderStatus } from "@/server/admin/orders";
import { changeOrderStatus } from "@/app/actions/admin/orders";
import { Notice } from "../notice";
import { Pager } from "../pager";
import type { StaffArea } from "../shell";
import { ui } from "../ui";

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export async function OrdersPage({ area, sp }: { area: StaffArea; sp: SP }) {
  const statusRaw = one(sp.status) as OrderStatus | undefined;
  const status = statusRaw && ORDER_STATUSES.includes(statusRaw) ? statusRaw : undefined;
  const q = one(sp.q)?.trim().slice(0, 80) || undefined;
  const page = Math.min(Math.max(Number(one(sp.page)) || 1, 1), 1000);
  const [t, tc, ts, f, locale, data] = await Promise.all([
    getTranslations("admin.orders"), getTranslations("admin.common"), getTranslations("order.statuses"), getFormatter(), getLocale(),
    listOrdersAdmin({ status, q, page }),
  ]);
  const L = locale as "ru" | "uz";
  return (
    <>
      <h1 className={ui.h1}>{t("title")}</h1>
      <form method="get" className="mt-6 flex flex-wrap items-end gap-3" role="search">
        <label className={`${ui.label} min-w-[14rem] flex-1`}>{t("search")}
          <input name="q" defaultValue={q} className={ui.input} placeholder={t("searchPh")} />
        </label>
        <label className={ui.label}>{t("status")}
          <select name="status" defaultValue={status ?? ""} className={ui.select}>
            <option value="">{tc("all")}</option>
            {ORDER_STATUSES.map((s) => <option key={s} value={s}>{ts(s)}</option>)}
          </select>
        </label>
        <button className={ui.btn}>{tc("apply")}</button>
        {(q || status) && <Link href={`${area.base}/orders`} className={ui.btnGhost}>{tc("reset")}</Link>}
      </form>
      <p className="mt-4 text-sm text-ink-soft">{tc("found", { n: data.total })}</p>
      {data.rows.length === 0 ? (
        <p className="mt-6 text-ink-soft">{q || status ? t("emptyFiltered") : t("empty")}</p>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className={ui.table}>
            <thead><tr>
              <th className={ui.th}>№</th><th className={ui.th}>{t("date")}</th><th className={ui.th}>{t("buyer")}</th>
              <th className={ui.th}>{t("phone")}</th><th className={ui.th}>{t("status")}</th><th className={`${ui.th} text-right`}>{t("total")}</th>
            </tr></thead>
            <tbody>
              {data.rows.map((o) => (
                <tr key={o.id} className="hover:bg-ink/[0.03]">
                  <td className={ui.td}><Link className={ui.link} href={`${area.base}/orders/${o.id}`}>№{o.id}</Link></td>
                  <td className={`${ui.td} whitespace-nowrap`}>{f.dateTime(o.createdAt, { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Tashkent" })}</td>
                  <td className={ui.td}><span className="block max-w-[16rem] truncate">{o.buyer ?? "—"}</span><span className="block max-w-[16rem] truncate text-xs text-ink-soft">{o.email}</span></td>
                  <td className={`${ui.td} whitespace-nowrap tabular-nums`}>{o.phone}</td>
                  <td className={`${ui.td} whitespace-nowrap`}>{ts(o.status)}{o.kitId ? <span className="ml-1 text-xs text-ink-soft">· {t("promo")}</span> : null}</td>
                  <td className={`${ui.td} whitespace-nowrap text-right tabular-nums`}>{formatUzs(o.total, L)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pager path={`${area.base}/orders`} params={{ q, status }} page={page} pages={data.pages} />
    </>
  );
}

export async function OrderPage({ area, id, sp }: { area: StaffArea; id: number; sp: SP }) {
  const [t, ts, tp, f, locale, data] = await Promise.all([
    getTranslations("admin.orders"), getTranslations("order.statuses"), getTranslations("order"), getFormatter(), getLocale(), getOrderAdmin(id),
  ]);
  const L = locale as "ru" | "uz";
  if (!data) return <><h1 className={ui.h1}>{t("notFound")}</h1><p className="mt-4"><Link className={ui.link} href={`${area.base}/orders`}>{t("back")}</Link></p></>;
  const { order: o, buyer, items, history, payments } = data;
  const next = NEXT_STATUS[o.status];
  const dt = (d: Date) => f.dateTime(d, { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Tashkent" });
  const pay = o.paymentMethod === "promo" ? tp("promo") : o.paymentMethod === "on_delivery" ? tp("on_delivery") : (o.paymentProvider ?? o.paymentMethod);
  return (
    <>
      <p><Link className={ui.link} href={`${area.base}/orders`}>{t("back")}</Link></p>
      <h1 className={`${ui.h1} mt-4`}>{tp("title", { id: o.id })}</h1>
      <p className="mt-2 text-ink-soft">{dt(o.createdAt)} · {ts(o.status)}</p>
      <Notice sp={sp} />

      <section aria-labelledby="st" className={`${ui.card} mt-6`}>
        <h2 id="st" className={ui.h2}>{t("changeStatus")}</h2>
        {next.length === 0 ? <p className="mt-2 text-ink-soft">{t("final")}</p> : (
          <div className="mt-3 flex flex-wrap gap-2">
            {next.map((to) => (
              <form key={to} action={changeOrderStatus}>
                <input type="hidden" name="area" value={area.kind} />
                <input type="hidden" name="id" value={o.id} />
                <input type="hidden" name="to" value={to} />
                <button className={to === "cancelled" ? ui.btnDanger : ui.btnGhost}>{t(`to_${to}`)}</button>
              </form>
            ))}
          </div>
        )}
        {next.includes("cancelled") && <p className="mt-3 text-sm text-ink-soft">{t("cancelNote")}</p>}
      </section>

      <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
        <section className={ui.card} aria-labelledby="buyer">
          <h2 id="buyer" className={ui.h2}>{t("buyer")}</h2>
          <dl className="mt-3 space-y-2 text-sm">
            <div><dt className="text-ink-soft">{t("name")}</dt><dd className="[overflow-wrap:anywhere]">{buyer?.name ?? "—"}{buyer?.email ? ` · ${buyer.email}` : ""}</dd></div>
            <div><dt className="text-ink-soft">{tp("phone")}</dt><dd><a className={ui.link} href={`tel:${o.phone.replace(/[^\d+]/g, "")}`}>{o.phone}</a></dd></div>
            <div><dt className="text-ink-soft">{tp("address")}</dt><dd className="whitespace-pre-line [overflow-wrap:anywhere]">{o.deliveryAddress}</dd></div>
            {o.comment && <div><dt className="text-ink-soft">{tp("comment")}</dt><dd className="whitespace-pre-line [overflow-wrap:anywhere]">{o.comment}</dd></div>}
            <div><dt className="text-ink-soft">{tp("payment")}</dt><dd>{pay}</dd></div>
          </dl>
        </section>
        <section className={ui.card} aria-labelledby="hist">
          <h2 id="hist" className={ui.h2}>{t("history")}</h2>
          <ol className="mt-3 space-y-2 text-sm">
            {history.map((h, i) => {
              const d = h.diff as { from?: string; to?: string } | null;
              return <li key={i}><span className="text-ink-soft">{dt(h.createdAt)}</span> — {d?.from && d?.to ? `${ts(d.from as never)} → ${ts(d.to as never)}` : h.action} {h.who ? <span className="text-ink-soft">({h.who})</span> : null}</li>;
            })}
            <li><span className="text-ink-soft">{dt(o.createdAt)}</span> — {t("created")}</li>
          </ol>
          {payments.length > 0 && (
            <>
              <h3 className="mt-4 font-semibold">{t("payments")}</h3>
              <ul className="mt-2 space-y-1 text-sm">{payments.map((p) => <li key={p.id}>{p.provider} · {p.mode} · {p.status} · {formatUzs(p.amountUzs, L)}</li>)}</ul>
            </>
          )}
        </section>
      </div>

      <section className="mt-6" aria-labelledby="items">
        <h2 id="items" className={ui.h2}>{tp("items")}</h2>
        <div className="mt-3 overflow-x-auto">
          <table className={ui.table}>
            <thead><tr><th className={ui.th}>{t("product")}</th><th className={ui.th}>{t("sku")}</th><th className={`${ui.th} text-right`}>{t("qty")}</th><th className={`${ui.th} text-right`}>{t("price")}</th><th className={`${ui.th} text-right`}>{t("sum")}</th></tr></thead>
            <tbody>
              {items.map((it) => (
                <tr key={it.id}>
                  <td className={ui.td}><Link className={ui.link} href={`${area.base}/products/${it.productId}`}>{tr(it.name, L)}</Link></td>
                  <td className={`${ui.td} whitespace-nowrap text-ink-soft`}>{it.sku}</td>
                  <td className={`${ui.td} text-right tabular-nums`}>{Number(it.qty)}</td>
                  <td className={`${ui.td} whitespace-nowrap text-right tabular-nums`}>{formatUzs(it.price, L)}</td>
                  <td className={`${ui.td} whitespace-nowrap text-right tabular-nums`}>{formatUzs(it.price * Number(it.qty), L)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot><tr><td colSpan={4} className="px-2 pt-3 text-right font-semibold">{tp("total")}</td><td className="px-2 pt-3 text-right font-extrabold tabular-nums whitespace-nowrap">{formatUzs(o.totalUzs, L)}</td></tr></tfoot>
          </table>
        </div>
      </section>
    </>
  );
}
