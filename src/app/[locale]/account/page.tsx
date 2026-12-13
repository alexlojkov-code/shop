import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { dbReady } from "@/db";
import { Link } from "@/i18n/navigation";
import { formatUzs } from "@/lib/money";
import { listOrders } from "@/server/orders";
import { listProjects } from "@/server/room";
import { SignOutButton } from "@/components/sign-out-button";
import { redirect } from "@/i18n/navigation";
import { getUser } from "@/lib/session";

export default async function Account({ params }: { params: Promise<{ locale: "ru" | "uz" }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await dbReady();
  const user = await getUser();
  if (!user) return redirect({ href: "/login", locale });
  const [t, to, format, orders, projects] = await Promise.all([
    getTranslations("account"), getTranslations("order"), getFormatter(), listOrders(user.id), listProjects(user.id),
  ]);

  return (
    <section className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-[clamp(2.25rem,5vw,4rem)] font-extrabold leading-none tracking-[-0.045em]">{t("title")}</h1>
      <p className="mt-2 text-ink-soft">{t("hello", { name: user.name })}</p>
      <dl className="mt-6 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
        <dt className="text-ink-soft">Email</dt><dd className="break-all">{user.email}</dd>
        <dt className="text-ink-soft">{t("role")}</dt><dd>{t(`roles.${user.role}`)}</dd>
      </dl>
      <h2 className="mt-10 text-xl font-semibold">{t("orders")}</h2>
      {orders.length === 0 ? (
        <p className="mt-2 text-ink-soft">{t("ordersEmpty")} <Link href="/catalog" className="underline underline-offset-4">{(await getTranslations("catalog"))("title")}</Link></p>
      ) : (
        <ul className="mt-3 divide-y divide-grout rounded-xl border border-grout bg-panel">
          {orders.map((o) => (
            <li key={o.id}>
              <Link href={`/account/orders/${o.id}`} className="flex flex-wrap items-center justify-between gap-2 p-4 hover:bg-paper">
                <span className="tabular-nums">{t("orderLine", {
                  id: o.id,
                  date: format.dateTime(o.createdAt, { dateStyle: "medium", timeZone: "Asia/Tashkent" }),
                  total: formatUzs(o.total, locale),
                })}</span>
                <span className="text-sm text-ink-soft">{to(`statuses.${o.status}`)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <h2 className="mt-8 text-xl font-semibold">{t("projects")}</h2>
      {projects.length === 0 ? (
        <p className="mt-2 text-ink-soft">{t("projectsEmpty")} <Link href="/room" className="underline underline-offset-4">{(await getTranslations("room"))("title")}</Link></p>
      ) : (
        <ul className="mt-3 divide-y divide-grout rounded-xl border border-grout bg-panel">
          {projects.map((p) => {
            const sc = p.scene as { w?: number; l?: number };
            return (
              <li key={p.token}>
                <Link href={{ pathname: "/room", query: { p: p.token } }} className="block p-4 hover:bg-paper">
                  {t("projectLine", {
                    w: String(sc.w ?? "?").replace(".", ","), l: String(sc.l ?? "?").replace(".", ","),
                    date: format.dateTime(p.updatedAt, { dateStyle: "medium", timeZone: "Asia/Tashkent" }),
                  })}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <div className="mt-10 border-t border-grout pt-4 sm:hidden">
        <SignOutButton label={(await getTranslations("nav"))("logout")} />
      </div>
    </section>
  );
}
