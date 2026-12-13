import { describe, expect, it } from "vitest";
import { calcQty } from "./calc";
import { cleanQty, sellPrice, sellUnit } from "./pricing";

const tile = { priceUzs: 129000, unit: "m2" as const, packSize: "1.44", category: "porcelain" };

describe("цены", () => {
  it("плитка с упаковкой продаётся упаковками, цена = м² × упаковка", () => {
    expect(sellUnit(tile)).toBe("pack");
    expect(sellPrice(tile)).toBe(185760);
  });
  it("металлочерепица без упаковки — за м²", () => {
    const roof = { priceUzs: 78000, unit: "m2" as const, packSize: null };
    expect(sellUnit(roof)).toBe("m2");
    expect(sellPrice(roof)).toBe(78000);
  });
});

describe("количество в корзине", () => {
  it("только целое 1…9999", () => {
    expect(cleanQty(3)).toBe(3);
    expect(cleanQty("2,7")).toBe(2);
    for (const bad of [0, -1, 10000, NaN, "abc", null, Infinity]) expect(cleanQty(bad)).toBeNull();
  });
});

describe("калькулятор", () => {
  it("плитка: 20 м² + 10 % = 22 м² → 16 упаковок по 1,44", () => {
    expect(calcQty(tile, { areaM2: 20 })?.qty).toBe(16);
  });
  it("ламинат: 18 м² + 7 % → 10 упаковок по 2,13", () => {
    expect(calcQty({ priceUzs: 1, unit: "m2", packSize: "2.13", category: "laminate" }, { areaM2: 18 })?.qty).toBe(10);
  });
  it("обои: стены 30 м² при высоте 2,7 → 11 полос, 3 полосы с рулона → 4 рулона", () => {
    expect(calcQty({ priceUzs: 1, unit: "roll", packSize: null, category: "wallpaper" }, { areaM2: 30, wallHeightM: 2.7 })?.qty).toBe(4);
  });
  it("краска: 40 м² × 2 слоя = 10 л → 2 банки по 9 л", () => {
    expect(calcQty({ priceUzs: 1, unit: "pcs", packSize: "9", category: "paint" }, { areaM2: 40 })?.qty).toBe(2);
  });
  it("кирпич: 10 м² × 51 шт. + 5 % = 536 шт.", () => {
    expect(calcQty({ priceUzs: 1, unit: "pcs", packSize: null, category: "facing-brick" }, { areaM2: 10 })?.qty).toBe(536);
  });
  it("плохая площадь → null", () => {
    for (const a of [0, -5, NaN, 1e9]) expect(calcQty(tile, { areaM2: a })).toBeNull();
  });
  it("гипсокартон: листы по 3 м² с запасом 10%", () => {
    expect(calcQty({ priceUzs: 1, unit: "sheet", packSize: "3", category: "gipsokarton" }, { areaM2: 20 })?.qty).toBe(8);
  });
  it("крепёж и профили без калькулятора по площади", () => {
    expect(calcQty({ priceUzs: 1, unit: "pack", packSize: "1000", category: "shurupy-i-samorezy" }, { areaM2: 20 })).toBeNull();
  });
});
