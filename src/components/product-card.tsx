import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { formatUzs, tr } from "@/lib/money";
import { Swatch } from "./swatch";

export type CardProduct = {
  slug: string; name: { ru: string; uz: string }; priceUzs: number; unit: string; stock: number;
  brand: string | null; color: string | null; tileW: number | null; tileH: number | null; image?: string | null;
};

export async function ProductCard({ p, locale }: { p: CardProduct; locale: "ru" | "uz" }) {
  const [t, tu] = await Promise.all([getTranslations("catalog"), getTranslations("unit")]);
  const name = tr(p.name, locale);
  return (
    <li className="relative flex flex-col bg-panel has-[a:focus-visible]:z-10 has-[a:focus-visible]:outline-3 has-[a:focus-visible]:outline-tape has-[a:focus-visible]:outline-solid">
      {p.image ? (
        <div className="relative aspect-[4/3] w-full border-b border-grout bg-white">
          <Image src={p.image} alt="" fill sizes="(min-width: 768px) 30vw, 50vw" className="object-contain p-3" />
        </div>
      ) : (
        <Swatch v={{ color: p.color, tileW: p.tileW, tileH: p.tileH }} className="aspect-[4/3] w-full border-0 border-b" />
      )}
      <div className="flex flex-1 flex-col gap-1 p-4">
        {p.brand && <span className="text-xs text-ink-soft">{p.brand}</span>}
        <h3 className="line-clamp-3 text-sm font-medium leading-snug [overflow-wrap:anywhere]">
          <Link href={`/p/${p.slug}`} className="after:absolute after:inset-0 focus-visible:outline-none">{name}</Link>
        </h3>
        <p className="mt-auto pt-3 tabular-nums">
          <span className="font-semibold">{formatUzs(p.priceUzs, locale)}</span>{" "}
          <span className="text-sm text-ink-soft">{t("perUnit", { unit: tu(p.unit) })}</span>
        </p>
        {p.stock <= 0 && <p className="text-sm text-danger">{t("outOfStock")}</p>}
      </div>
    </li>
  );
}
