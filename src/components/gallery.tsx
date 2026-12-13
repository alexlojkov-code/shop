"use client";
import Image from "next/image";
import { useState } from "react";
import { useTranslations } from "next-intl";

/** Фото товара: большое + миниатюры (если фото больше одного). */
export function Gallery({ images, alt }: { images: string[]; alt: string }) {
  const t = useTranslations("product");
  const [i, setI] = useState(0);
  return (
    <div>
      <div className="relative aspect-square w-full overflow-hidden rounded-xl border border-grout bg-white">
        <Image src={images[i]} alt={alt} fill priority sizes="(min-width: 768px) 50vw, 100vw" className="object-contain p-6" />
      </div>
      {images.length > 1 && (
        <ul className="mt-3 flex flex-wrap gap-2">
          {images.map((src, n) => (
            <li key={src}>
              <button type="button" onClick={() => setI(n)} aria-pressed={i === n} aria-label={t("photo", { n: n + 1 })}
                className="relative block size-16 overflow-hidden rounded-lg border border-grout bg-white aria-pressed:outline-3 aria-pressed:outline-tape aria-pressed:outline-solid">
                <Image src={src} alt="" fill sizes="64px" className="object-contain p-1" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
