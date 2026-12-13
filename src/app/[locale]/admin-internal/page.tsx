import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { sql } from "drizzle-orm";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { db, getDbKind, schema as s } from "@/db";
import { getUser, hasRole } from "@/lib/session";
import { listAdmins } from "@/server/admins";
import { AdminsPanel } from "@/components/admin/admins-panel";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/**
 * Скрытая админка. Открывается только по секретному пути ADMIN_PATH (см. src/proxy.ts)
 * и только для роли admin; всем остальным — обычная 404, без намёка, что тут что-то есть.
 */
export default async function Admin({ params }: { params: Promise<{ locale: "ru" | "uz" }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await getUser();
  if (!user || !hasRole(user.role, "admin")) notFound();
  const t = await getTranslations("admin");

  const count = async (table: typeof s.products | typeof s.user | typeof s.orders | typeof s.categories) =>
    (await db.select({ n: sql<number>`count(*)::int` }).from(table))[0].n;
  const [products, users, orders, categories, admins] = await Promise.all([count(s.products), count(s.user), count(s.orders), count(s.categories), listAdmins()]);

  return (
    <section className="mx-auto max-w-4xl px-4 py-12">
      <h1 className="text-[clamp(2.25rem,5vw,4rem)] font-extrabold leading-none tracking-[-0.045em]">{t("title")}</h1>
      <p className="mt-2 text-ink-soft">{t("intro")}</p>
      <h2 className="mt-8 font-semibold">{t("stats")}</h2>
      <dl className="mt-3 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-grout bg-grout sm:grid-cols-4">
        {[["products", products], ["users", users], ["orders", orders], ["categories", categories]].map(([k, v]) => (
          <div key={k} className="bg-panel p-4">
            <dt className="text-sm text-ink-soft">{k}</dt>
            <dd className="text-2xl font-semibold">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-sm text-ink-soft">{t("db")}: {getDbKind()}</p>
      <AdminsPanel admins={admins} meId={user.id} />
    </section>
  );
}
