import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { dbReady } from "@/db";
import { Link, redirect } from "@/i18n/navigation";
import { formatUzs, tr } from "@/lib/money";
import { formatUzPhone } from "@/lib/phone";
import { getUser, hasRole } from "@/lib/session";
import { getOrder } from "@/server/orders";

export const metadata: Metadata = { robots: { index: false } };

export default async function OrderPage({ params, searchParams }: {
  params: Promise<{ locale: "ru" | "uz"; id: string }>; searchParams: Promise<{ new?: string }>;
}) {
  const [{ locale, id }, sp] = await Promise.all([params, searchParams]);
  setRequestLocale(locale);
  await dbReady();
  const user = await getUser();
  if (!user) return redirect({ href: "/login", locale });
  const orderId = Number(id);
  if (!Number.isInteger(orderId) || orderId < 1 || orderId > 2_000_000_000) notFound();
  const data = await getOrder(orderId, { id: user.id, canSeeAll: hasRole(user.role, "seller") });
  if (!data) notFound(); // чужой заказ — как несуществующий
  const { order, items } = data;
  const [t, format] = await Promise.all([getTranslations("order"), getFormatter()]);

  return (
    <section className="mx-auto max-w-3xl px-4 pb-16 pt-8">
      <Link href="/account" className="text-sm text-ink-soft hover:text-ink">{t("back")}</Link>
      <h1 className="mt-2 text-[clamp(2.25rem,5vw,4rem)] font-extrabold leading-none tracking-[-0.045em]">{t("title", { id: order.id })}</h1>
      {sp.new === "1" && <p role="status" className="mt-4 rounded-lg border-l-4 border-tape bg-panel p-4">{t("created")}</p>}

      <dl className="mt-6 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
        <dt className="text-ink-soft">{t("status")}</dt><dd className="font-medium">{t(`statuses.${order.status}`)}</dd>
        <dt className="text-ink-soft">{t("date")}</dt><dd>{format.dateTime(order.createdAt, { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Tashkent" })}</dd>
        <dt className="text-ink-soft">{t("phone")}</dt><dd className="tabular-nums">{formatUzPhone(order.phone)}</dd>
        <dt className="text-ink-soft">{t("address")}</dt><dd className="whitespace-pre-line [overflow-wrap:anywhere]">{order.deliveryAddress}</dd>
        {order.comment && (<><dt className="text-ink-soft">{t("comment")}</dt><dd className="whitespace-pre-line [overflow-wrap:anywhere]">{order.comment}</dd></>)}
        <dt className="text-ink-soft">{t("payment")}</dt><dd>{order.paymentMethod === "promo" ? t("promo") : t("on_delivery")}</dd>
      </dl>

      <h2 className="mt-10 text-lg font-semibold">{t("items")}</h2>
      <ul className="mt-3 divide-y divide-grout rounded-xl border border-grout bg-panel">
        {items.map((i, n) => (
          <li key={n} className="flex justify-between gap-4 p-4 text-sm">
            <span className="min-w-0 [overflow-wrap:anywhere]">
              <Link href={`/p/${i.slug}`} className="hover:underline">{tr(i.name, locale)}</Link>
              <span className="text-ink-soft"> — {Number(i.qty)} × {formatUzs(i.price, locale)}</span>
            </span>
            <span className="shrink-0 tabular-nums">{formatUzs(i.price * Number(i.qty), locale)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 flex items-baseline justify-between px-4">
        <span>{t("total")}</span><span className="text-2xl font-semibold tabular-nums">{formatUzs(order.totalUzs, locale)}</span>
      </p>
    </section>
  );
}
