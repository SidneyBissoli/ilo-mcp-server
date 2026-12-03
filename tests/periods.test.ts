import { describe, expect, it } from "vitest";
import { periodAfterRelease, periodEnd } from "../src/ilostat/periods.js";

describe("periodEnd", () => {
  it.each([
    ["2027", "2027-12-31"],
    ["2026-Q1", "2026-03-31"],
    ["2026-Q3", "2026-09-30"],
    ["2024-M02", "2024-02-29"],
    ["2025-02", "2025-02-28"],
    ["2026-S1", "2026-06-30"],
  ])("%s termina em %s", (p, fim) => expect(periodEnd(p)).toBe(fim));

  it.each(["2026-Q5", "2026-M13", "abc", ""])("%s ilegível → null", (p) => expect(periodEnd(p)).toBeNull());
});

describe("periodAfterRelease", () => {
  it("ano da edição ainda não terminado conta (estimativa do ano corrente)", () => {
    expect(periodAfterRelease("2025", "2025-12-02")).toBe(true);
    expect(periodAfterRelease("2024", "2025-12-02")).toBe(false);
  });
  it("trimestre fechado antes da edição não conta", () => {
    expect(periodAfterRelease("2026-Q3", "2026-11-29")).toBe(false);
    expect(periodAfterRelease("2026-Q4", "2026-11-29")).toBe(true);
  });
  it("sem edição ou período ilegível: não afirma", () => {
    expect(periodAfterRelease("2030", null)).toBe(false);
    expect(periodAfterRelease("x", "2025-12-02")).toBe(false);
    expect(periodAfterRelease(null, "2025-12-02")).toBe(false);
  });
});
