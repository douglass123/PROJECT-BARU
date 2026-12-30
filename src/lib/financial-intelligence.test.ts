import { describe, expect, it } from "vitest";
import { analyzeFinancialTrend } from "./financial-intelligence";

describe("financial intelligence", () => {
  it("returns no score when the selected period has no financial activity", () => {
    const result = analyzeFinancialTrend([
      { day: "2026-12-01", income: 0n, expense: 0n },
      { day: "2026-12-02", income: 0n, expense: 0n },
    ]);
    expect(result.hasData).toBe(false);
    expect(result.healthScore).toBeNull();
    expect(result.projected30DayNetMinor).toBeNull();
  });

  it("calculates savings rate, expense pressure and a transparent 30-day projection", () => {
    const result = analyzeFinancialTrend([
      { day: "2026-12-01", income: 1_000_000n, expense: 400_000n },
      { day: "2026-12-02", income: 500_000n, expense: 300_000n },
    ]);
    expect(result.savingsRatePct).toBe(53.33);
    expect(result.expensePressurePct).toBe(46.66);
    expect(result.projected30DayNetMinor).toBe(12_000_000n);
    expect(result.healthScore).not.toBeNull();
  });

  it("does not produce infinite momentum when the previous window is zero", () => {
    const result = analyzeFinancialTrend([
      { day: "2026-12-01", income: 0n, expense: 0n },
      { day: "2026-12-02", income: 0n, expense: 0n },
      { day: "2026-12-03", income: 300n, expense: 100n },
      { day: "2026-12-04", income: 200n, expense: 100n },
    ]);
    expect(result.netMomentumPct).toBeNull();
    expect(Number.isFinite(result.healthScore ?? 0)).toBe(true);
  });

  it("does not invent a health score when there is no income baseline", () => {
    const result = analyzeFinancialTrend([
      { day: "2026-12-01", income: 0n, expense: 500n },
      { day: "2026-12-02", income: 0n, expense: 200n },
    ]);
    expect(result.hasData).toBe(true);
    expect(result.healthScore).toBeNull();
    expect(result.expensePressurePct).toBeNull();
  });

  it("keeps negative cashflow projections negative", () => {
    const result = analyzeFinancialTrend([
      { day: "2026-12-01", income: 100n, expense: 300n },
      { day: "2026-12-02", income: 100n, expense: 300n },
    ]);
    expect(result.projected30DayNetMinor).toBe(-12_000n);
  });
});
