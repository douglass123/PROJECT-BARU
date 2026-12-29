import { describe, expect, it } from "vitest";
import { formatMoney, parseMoney, signedBalance } from "./money";

describe("money utilities", () => {
  it("parses IDR and JPY as whole currency units", () => {
    expect(parseMoney("125000", "IDR")).toBe(125000n);
    expect(parseMoney("500", "JPY")).toBe(500n);
  });

  it("parses USD without floating point", () => {
    expect(parseMoney("12.34", "USD")).toBe(1234n);
  });

  it("rejects invalid precision and zero", () => {
    expect(() => parseMoney("12.345", "USD")).toThrow();
    expect(() => parseMoney("0", "IDR")).toThrow();
  });

  it("formats money and reconciles signed entries", () => {
    expect(formatMoney(1234n, "USD")).toBe("USD 12,34");
    expect(signedBalance([1000n, -250n, -100n])).toBe(650n);
  });
});
