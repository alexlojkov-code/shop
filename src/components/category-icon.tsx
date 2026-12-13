/**
 * Значок-образец материала для категорий без фото: узнаваемый рисунок (кладка, доски, плитка…) в цвете товаров категории.
 * Цвет линий подбирается под яркость основного цвета, чтобы рисунок читался и на тёмном, и на светлом.
 */
function luma(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return 0.5;
  const n = parseInt(m[1], 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}
const lines = (hex: string) => (luma(hex) > 0.55 ? "rgba(0,0,0,.28)" : "rgba(255,255,255,.42)");

export function CategoryIcon({ slug, color }: { slug: string; color: string | null }) {
  // Белая краска на белой плашке не видна — для почти белых цветов берём спокойный голубо-серый.
  const c = !color ? "#9a9690" : luma(color) > 0.85 && slug === "paint" ? "#7b93ad" : color;
  const k = lines(c);
  const sw = { stroke: k, strokeWidth: 1.6, fill: "none" } as const;
  let art: React.ReactNode;

  switch (slug) {
    case "porcelain": // крупный формат 2×2
      art = <><rect x="8" y="8" width="48" height="48" rx="2" fill={c} /><path d="M32 8v48M8 32h48" {...sw} strokeWidth={2.2} /><path d="M12 26 26 12M38 26 52 12" stroke="rgba(255,255,255,.25)" strokeWidth="2" /></>;
      break;
    case "tile": // мелкая плитка 4×4
      art = <><rect x="8" y="8" width="48" height="48" rx="2" fill={c} /><path d="M20 8v48M32 8v48M44 8v48M8 20h48M8 32h48M8 44h48" {...sw} /></>;
      break;
    case "laminate": // доски вразбежку
      art = <><rect x="8" y="10" width="48" height="44" rx="2" fill={c} /><path d="M8 21h48M8 32h48M8 43h48M30 10v11M46 21v11M20 32v11M38 43v11" {...sw} /><path d="M12 15.5h12M34 26.5h8M24 37.5h14M14 48.5h18" stroke={k} strokeWidth=".8" opacity=".7" /></>;
      break;
    case "wallpaper": // рулон с полотном
      art = <><rect x="14" y="18" width="34" height="38" fill={c} /><path d="M20 26l4 4-4 4-4-4zM34 26l4 4-4 4-4-4zM27 40l4 4-4 4-4-4zM41 40l4 4-4 4-4-4z" fill={k} /><rect x="10" y="9" width="44" height="11" rx="5.5" fill={c} /><ellipse cx="50" cy="14.5" rx="3.5" ry="5.5" fill={k} /></>;
      break;
    case "paint": // ведро с подтёком
      art = <><path d="M14 22h36l-3 32H17z" fill="#e9e9e4" stroke="#55554f" strokeWidth="1.4" /><path d="M14 22h36v9c0 2-2 2-2 6s-3 4-3 0-3-4-3-1-3 3-3 0V31H14z" fill={c} /><ellipse cx="32" cy="22" rx="18" ry="4" fill={c} stroke="#55554f" strokeWidth="1.4" /><path d="M18 20c0-10 28-10 28 0" fill="none" stroke="#55554f" strokeWidth="1.6" /></>;
      break;
    case "facade-panels": // вертикальные панели с крепежом
      art = <><rect x="8" y="8" width="48" height="48" rx="2" fill={c} /><path d="M20 8v48M32 8v48M44 8v48" {...sw} strokeWidth={2} /><g fill={k}>{[14, 26, 38, 50].flatMap((x) => [14, 50].map((y) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.3" />))}</g></>;
      break;
    case "facing-brick": // кладка
      art = <><rect x="8" y="9" width="48" height="46" rx="2" fill={c} /><path d="M8 20.5h48M8 32h48M8 43.5h48M24 9v11.5M44 9v11.5M14 20.5V32M34 20.5V32M54 20.5V32M24 32v11.5M44 32v11.5M14 43.5V55M34 43.5V55" {...sw} strokeWidth={2} /></>;
      break;
    case "plaster": // мазки шпателя
      art = <><rect x="8" y="8" width="48" height="48" rx="2" fill={c} /><path d="M10 18c8-5 14 3 22-1s14-4 22 0M10 30c7 4 15-4 23 0s13 3 21-1M10 42c9-4 13 4 22 0s15-3 22 1M10 53c8-3 16 2 24-1" {...sw} /></>;
      break;
    case "metal-roof": // ступени металлочерепицы
      art = <><rect x="8" y="8" width="48" height="48" rx="2" fill={c} /><path d="M8 20q6 5 12 0t12 0 12 0 12 0M8 34q6 5 12 0t12 0 12 0 12 0M8 48q6 5 12 0t12 0 12 0 12 0" {...sw} strokeWidth={2} /><path d="M8 22h48M8 36h48M8 50h48" stroke="rgba(0,0,0,.25)" strokeWidth="1.2" /></>;
      break;
    case "soft-roof": // «бобровый хвост»
      art = <><rect x="8" y="8" width="48" height="48" rx="2" fill={c} /><path d="M8 20a6 6 0 0 0 12 0a6 6 0 0 0 12 0a6 6 0 0 0 12 0a6 6 0 0 0 12 0M2 34a6 6 0 0 0 12 0a6 6 0 0 0 12 0a6 6 0 0 0 12 0a6 6 0 0 0 12 0a6 6 0 0 0 12 0M8 48a6 6 0 0 0 12 0a6 6 0 0 0 12 0a6 6 0 0 0 12 0a6 6 0 0 0 12 0" {...sw} strokeWidth={1.8} /></>;
      break;
    case "profiled-sheet": // трапециевидная волна
      art = <><path d="M6 20l6-8h8l6 8h6l6-8h8l6 8h6v34H6z" fill={c} /><path d="M12 12v42M20 12v42M38 12v42M46 12v42" {...sw} /><path d="M6 20l6-8h8l6 8h6l6-8h8l6 8h6" fill="none" stroke={k} strokeWidth="1.4" /></>;
      break;
    default:
      art = <rect x="8" y="8" width="48" height="48" rx="4" fill={c} />;
  }

  return (
    <svg viewBox="0 0 64 64" aria-hidden className="absolute inset-0 size-full">
      <defs><clipPath id={`ci-${slug}`}><rect x="8" y="8" width="48" height="48" rx="4" /></clipPath></defs>
      {slug === "paint" || slug === "wallpaper" ? art : <g clipPath={`url(#ci-${slug})`}>{art}</g>}
    </svg>
  );
}
