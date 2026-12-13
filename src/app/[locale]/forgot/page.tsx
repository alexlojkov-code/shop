import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ForgotForm } from "@/components/password-forms";

export async function generateMetadata({ params }: { params: Promise<{ locale: "ru" | "uz" }> }): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: "forgot" });
  return { title: `${t("title")} — Velanto`, robots: { index: false } };
}

export default async function Forgot({ params }: { params: Promise<{ locale: "ru" | "uz" }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("forgot");
  return (
    <section className="mx-auto w-full max-w-sm px-4 py-12 sm:py-20">
      <h1 className="text-[clamp(2.25rem,5vw,4rem)] font-extrabold leading-none tracking-[-0.045em]">{t("title")}</h1>
      <p className="mt-3 text-ink-soft">{t("text")}</p>
      <ForgotForm />
    </section>
  );
}
