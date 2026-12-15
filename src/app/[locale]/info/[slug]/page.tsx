import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { tr } from "@/lib/money";
import { getPublicPage } from "@/server/site";

type Props = { params: Promise<{ locale: string; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const p = await getPublicPage(slug);
  return p ? { title: tr(p.title, locale as "ru" | "uz") } : {};
}

/** Статичная страница из админки. Текст выводим как абзацы — без HTML. */
export default async function InfoPage({ params }: Props) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const p = await getPublicPage(slug);
  if (!p) notFound();
  const L = locale as "ru" | "uz";
  const blocks = tr(p.body, L).replace(/\r\n?/g, "\n").split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
  return (
    <article className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="text-[clamp(2rem,5vw,3.4rem)] font-extrabold leading-none tracking-[-0.04em] [overflow-wrap:anywhere]">{tr(p.title, L)}</h1>
      <div className="mt-8 space-y-4 text-lg leading-relaxed">
        {blocks.map((b, i) => b.startsWith("## ")
          ? <h2 key={i} className="pt-4 text-2xl font-bold">{b.slice(3)}</h2>
          : <p key={i} className="whitespace-pre-line">{b}</p>)}
      </div>
    </article>
  );
}
