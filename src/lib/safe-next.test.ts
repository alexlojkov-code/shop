import { describe, expect, it } from "vitest";
import { safeNext } from "./safe-next";
import { normalizeUzPhone } from "./phone";

describe("возврат после входа", () => {
  it("пускает только свои пути", () => {
    expect(safeNext("/checkout")).toBe("/checkout");
    for (const bad of ["//evil.com", "https://evil.com", "/\\evil.com", "javascript:alert(1)", "/a?b=c", ["/checkout"], undefined])
      expect(safeNext(bad)).toBe("/account");
  });
});

describe("телефон", () => {
  it("принимает узбекские номера в любом написании", () => {
    expect(normalizeUzPhone("+998 90 123 45 67")).toBe("+998901234567");
    expect(normalizeUzPhone("90-123-45-67")).toBe("+998901234567");
    expect(normalizeUzPhone("998(33)1234567")).toBe("+998331234567");
  });
  it("отбрасывает чужие и короткие", () => {
    for (const bad of ["+7 900 123 45 67", "12345", "+998 12 345 67 89", ""]) expect(normalizeUzPhone(bad)).toBeNull();
  });
});
