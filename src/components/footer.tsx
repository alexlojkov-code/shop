import { getTranslations } from "next-intl/server";

export async function Footer() {
  const t = await getTranslations("footer");
  return (
    <footer className="border-t border-grout">
      <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-2 px-4 py-6 text-sm text-ink-soft">
        <span>{t("rights")}</span>
        <span>© {new Date().getFullYear()} shop</span>
      </div>
    </footer>
  );
}
