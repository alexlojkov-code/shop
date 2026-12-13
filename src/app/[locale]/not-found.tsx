import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

export default function NotFound() {
  const t = useTranslations("notFound");
  return (
    <section className="mx-auto max-w-xl px-4 py-24">
      <h1 className="text-[clamp(2.25rem,5vw,4rem)] font-extrabold leading-none tracking-[-0.045em]">{t("title")}</h1>
      <p className="mt-3 text-ink-soft">{t("text")}</p>
      <Link href="/" className="mt-8 inline-block rounded-full bg-ink px-5 py-3 font-medium text-paper">{t("home")}</Link>
    </section>
  );
}
