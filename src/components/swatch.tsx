import type { CSSProperties } from "react";

/**
 * Образец материала: цвет + сетка швов в реальном масштабе.
 * Квадрат образца = `spanMm` миллиметров (по умолчанию 1,2 м), поэтому 60×60 и 20×120 выглядят по-разному.
 */
export function swatchStyle(v: { color: string | null; tileW?: number | null; tileH?: number | null }, spanMm = 1200): CSSProperties {
  const base: CSSProperties = { backgroundColor: v.color ?? "var(--grout)" };
  if (!v.tileW || !v.tileH) return base;
  const w = (v.tileW / spanMm) * 100;
  const h = (v.tileH / spanMm) * 100;
  const line = "rgb(0 0 0 / 0.16)";
  return {
    ...base,
    backgroundImage: `linear-gradient(to right, ${line} 1px, transparent 1px), linear-gradient(to bottom, ${line} 1px, transparent 1px)`,
    backgroundSize: `${w}% ${h}%`,
  };
}

export function Swatch({ v, className = "", spanMm }: {
  v: { color: string | null; tileW?: number | null; tileH?: number | null }; className?: string; spanMm?: number;
}) {
  return <span aria-hidden className={`block border border-black/10 ${className}`} style={swatchStyle(v, spanMm)} />;
}
