export type VisProduct = {
  /** Запас на подрезку из админки (доля). */
  waste?: number;
  id: number; slug: string; name: string; brand: string | null; cat: string; catName: string;
  priceUzs: number; unit: string; packSize: string | null; sellUnit: string; sellPrice: number; stock: number;
  color: string; tileW: number | null; tileH: number | null; joint: number | null; gloss: number; repeat: number | null;
  surfaces: string[];
};
