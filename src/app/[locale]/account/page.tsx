import { getTranslations, setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { getUser } from "@/lib/session";

export default async function Account({ params }: { params: Promise<{ locale: "ru" | "uz" }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await getUser();
  if (!user) return redirect({ href: "/login", locale });
  const t = await getTranslations("account");

  return (
    <section className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-semibold tracking-tight">{t("title")}</h1>
      <p className="mt-2 text-ink-soft">{t("hello", { name: user.name })}</p>
      <dl className="mt-6 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
        <dt className="text-ink-soft">Email</dt><dd className="break-all">{user.email}</dd>
        <dt className="text-ink-soft">{t("role")}</dt><dd>{t(`roles.${user.role}`)}</dd>
      </dl>
      <h2 className="mt-10 text-xl font-semibold">{t("orders")}</h2>
      <p className="mt-2 text-ink-soft">{t("ordersEmpty")}</p>
      <h2 className="mt-8 text-xl font-semibold">{t("projects")}</h2>
      <p className="mt-2 text-ink-soft">{t("projectsEmpty")}</p>
    </section>
  );
}
