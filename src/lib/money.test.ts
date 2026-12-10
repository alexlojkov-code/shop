import { describe, expect, it } from "vitest";
import { formatUzs, tr } from "./money";

describe("formatUzs", () => {
  it("разделяет тысячи неразрывным пробелом", () => {
    expect(formatUzs(1250000, "ru")).toBe("1 250 000 сум");
    expect(formatUzs(2900, "uz")).toBe("2 900 soʻm");
  });
  it("округляет до целых сумов", () => {
    expect(formatUzs(999.6, "ru")).toBe("1 000 сум");
  });
});

describe("tr", () => {
  it("берёт русский, если узбекского нет", () => {
    expect(tr({ ru: "Плитка", uz: "" }, "uz")).toBe("Плитка");
  });
});
