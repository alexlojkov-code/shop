import { packSizeOf, sellUnit, type PricedProduct } from "./pricing";

/**
 * Сколько купить под площадь. Запас на подрезку — по категории.
 * Формулы простые и проверены тестами; на этапе 3 визуализатор считает по реальным стенам.
 */
export const WASTE: Record<string, number> = {
  porcelain: 0.1, tile: 0.1, laminate: 0.07, "facade-panels": 0.08, "facing-brick": 0.05,
  "metal-roof": 0.12, "soft-roof": 0.1, "profiled-sheet": 0.1, wallpaper: 0, paint: 0, plaster: 0,
  // Листовые материалы Velanto: packSize — м² в листе.
  gipsokarton: 0.1, akvapaneli: 0.1, "specialnye-plity": 0.1,
};

/** Калькулятор по площади имеет смысл только для отделки и листов; для крепежа и профилей — нет. */
export const supportsCalc = (category: string) => category in WASTE;

const ROLL = { width: 1.06, length: 10 }; // стандартный рулон обоев, м
const PAINT_L_PER_M2 = 1 / 8;             // ≈ 8 м² с литра за слой
const PLASTER_KG_PER_M2 = 2.5;            // фактурная штукатурка, слой ~1,5 мм
const BRICKS_PER_M2 = 51;                 // одинарный кирпич 250×65, шов 10 мм

/** waste — запас из админки (доля, 0.1 = 10 %); без него берём WASTE по категории. */
export type CalcInput = { areaM2: number; wallHeightM?: number; layers?: number; waste?: number };
export type CoverUnit = "m2" | "l" | "kg" | "strips";
export type CalcResult = { qty: number; covers: number; coversUnit: CoverUnit; wastePct: number } | null;

export function calcQty(p: PricedProduct & { category: string; name?: string }, input: CalcInput): CalcResult {
  const area = input.areaM2;
  if (!Number.isFinite(area) || area <= 0 || area > 100000) return null;
  if (!supportsCalc(p.category)) return null;
  const waste = input.waste != null && Number.isFinite(input.waste) && input.waste >= 0 && input.waste <= 1 ? input.waste : WASTE[p.category];
  const need = area * (1 + waste);
  const pack = packSizeOf(p);
  const unit = sellUnit(p);

  if (p.category === "wallpaper") {
    const h = input.wallHeightM && input.wallHeightM > 0 ? input.wallHeightM : 2.7;
    const length = /×\s*25\s*(м|m)/.test(p.name ?? "") ? 25 : ROLL.length;
    const stripsPerRoll = Math.max(1, Math.floor(length / (h + 0.1)));
    const strips = Math.ceil(area / h / ROLL.width);
    return { qty: Math.ceil(strips / stripsPerRoll), covers: strips, coversUnit: "strips", wastePct: 0 };
  }
  if (p.category === "paint") {
    const layers = input.layers && input.layers > 0 ? Math.min(input.layers, 5) : 2;
    const liters = area * layers * PAINT_L_PER_M2;
    return { qty: Math.ceil(liters / (pack ?? 1)), covers: Math.round(liters * 10) / 10, coversUnit: "l", wastePct: 0 };
  }
  if (p.category === "plaster") {
    const kg = area * PLASTER_KG_PER_M2;
    return { qty: Math.ceil(kg / (pack ?? 25)), covers: Math.ceil(kg), coversUnit: "kg", wastePct: 0 };
  }
  if (p.category === "facing-brick") {
    return { qty: Math.ceil(area * BRICKS_PER_M2 * (1 + waste)), covers: area, coversUnit: "m2", wastePct: waste * 100 };
  }
  if ((unit === "pack" || unit === "sheet") && pack) {
    const packs = Math.ceil(need / pack);
    return { qty: packs, covers: Math.round(packs * pack * 100) / 100, coversUnit: "m2", wastePct: waste * 100 };
  }
  return { qty: Math.ceil(need), covers: Math.ceil(need), coversUnit: "m2", wastePct: waste * 100 };
}
