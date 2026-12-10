import { describe, expect, it } from "vitest";
import { areasByProduct, fitOpening, normalizeRoom, roomFromTemplate, roomSchema, surfaceArea } from "./room";

const kitchen = roomFromTemplate({ slug: "kitchen", w: 3.2, l: 3.6, h: 2.7 });

describe("комната", () => {
  it("шаблон проходит проверку схемы", () => {
    expect(roomSchema.safeParse(kitchen).success).toBe(true);
  });
  it("площади: пол, стены за вычетом окна и двери", () => {
    expect(surfaceArea(kitchen, "floor")).toBe(11.52);
    expect(surfaceArea(kitchen, "wall0")).toBe(6.68); // 3,2×2,7 − 1,4×1,4
    expect(surfaceArea(kitchen, "wall1")).toBe(9.72);
    expect(surfaceArea(kitchen, "wall2")).toBe(6.8); // 8,64 − 0,9×2,05 = 6,795
  });
  it("одна краска на всех стенах — одна строка сметы", () => {
    const r = { ...kitchen, mats: { floor: 1, ceiling: 7, walls: [7, 7, 7, 9] as [number, number, number, number] } };
    const m = areasByProduct(r);
    expect(m.get(7)?.area).toBe(round(11.52 + 6.68 + 9.72 + 6.8));
    expect(m.get(9)?.area).toBe(9.72);
    expect(m.get(1)?.surfaces).toEqual(["floor"]);
  });
  it("проём не вылезает за стену и потолок", () => {
    const o = fitOpening({ w: 2, l: 3, h: 2.5 }, { id: "a", wall: 0, kind: "window", offset: 1.8, width: 3, height: 3, sill: 2.4 });
    expect(o.width).toBe(1.9);
    expect(o.offset + o.width).toBeLessThanOrEqual(2);
    expect(o.sill + o.height).toBeLessThanOrEqual(2.5);
  });
  it("уменьшили комнату — проёмы подогнались, размеры в пределах", () => {
    const r = normalizeRoom({ ...kitchen, w: 0.5, h: 99 });
    expect(r.w).toBe(1.2);
    expect(r.h).toBe(4.5);
    expect(roomSchema.safeParse(r).success).toBe(true);
  });
  it("схема отбивает мусор", () => {
    expect(roomSchema.safeParse({ ...kitchen, w: 1e9 }).success).toBe(false);
    expect(roomSchema.safeParse({ ...kitchen, openings: Array(13).fill(kitchen.openings[0]) }).success).toBe(false);
    expect(roomSchema.safeParse({ ...kitchen, mats: { ...kitchen.mats, floor: -1 } }).success).toBe(false);
  });
});

function round(v: number) { return Math.round(v * 100) / 100; }
