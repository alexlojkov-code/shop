import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { getUser, hasRole } from "@/lib/session";

export default async function Seller({ params }: { params: Promise<{ locale: "ru" | "uz" }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await getUser();
  if (!user) return redirect({ href: "/login", locale });
  if (!hasRole(user.role, "seller")) notFound();
  const t = await getTranslations("seller");
  return (
    <section className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-[clamp(2.25rem,5vw,4rem)] font-extrabold leading-none tracking-[-0.045em]">{t("title")}</h1>
      <p className="mt-2 text-ink-soft">{t("intro")}</p>
    </section>
  );
}
