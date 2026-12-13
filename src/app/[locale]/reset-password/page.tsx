import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { ResetForm } from "@/components/password-forms";

export const metadata: Metadata = { robots: { index: false }, referrer: "no-referrer" };

export default async function Reset({ params, searchParams }: {
  params: Promise<{ locale: "ru" | "uz" }>; searchParams: Promise<{ token?: string | string[]; error?: string }>;
}) {
  const [{ locale }, sp] = await Promise.all([params, searchParams]);
  setRequestLocale(locale);
  const t = await getTranslations("forgot");
  const token = typeof sp.token === "string" && /^[A-Za-z0-9_-]{10,200}$/.test(sp.token) ? sp.token : null;
  return (
    <section className="mx-auto w-full max-w-sm px-4 py-12 sm:py-20">
      <h1 className="text-[clamp(2.25rem,5vw,4rem)] font-extrabold leading-none tracking-[-0.045em]">{t("newTitle")}</h1>
      {token && !sp.error ? <ResetForm token={token} /> : (
        <p className="mt-6">{t("badToken")} <Link href="/forgot" className="underline underline-offset-4">{t("again")}</Link></p>
      )}
    </section>
  );
}
