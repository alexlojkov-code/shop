/**
 * Единица продажи и цена за неё. Считается только на сервере из данных базы.
 * - unit m² + размер упаковки → продаём упаковками, цена упаковки = цена м² × м² в упаковке;
 * - иначе продаём в единице товара (шт., рулон, м², лист…).
 */
export type Unit = "m2" | "m" | "pcs" | "pack" | "roll" | "sheet" | "l" | "kg";

export type PricedProduct = { priceUzs: number; unit: Unit; packSize: string | number | null };

export function packSizeOf(p: PricedProduct): number | null {
  const n = p.packSize == null ? null : Number(p.packSize);
  return n && n > 0 ? n : null;
}

export function sellUnit(p: PricedProduct): Unit {
  return p.unit === "m2" && packSizeOf(p) ? "pack" : p.unit;
}

export function sellPrice(p: PricedProduct): number {
  const pack = packSizeOf(p);
  return p.unit === "m2" && pack ? Math.round(p.priceUzs * pack) : p.priceUzs;
}

export const MAX_QTY = 9999;

/** Количество в корзине — целое 1…9999. Всё остальное отбрасываем. */
export function cleanQty(q: unknown): number | null {
  const n = typeof q === "string" ? Number(q.replace(",", ".")) : Number(q);
  if (!Number.isFinite(n)) return null;
  const i = Math.floor(n);
  return i >= 1 && i <= MAX_QTY ? i : null;
}
