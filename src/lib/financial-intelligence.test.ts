import { describe, expect, it } from "vitest";
import { analyzeFinancialTrend, detectExpenseAnomalies } from "./financial-intelligence";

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
    expect(result.projected30DayNetMinor).toBe(-6_000n);
  });

  it("flags a large expense spike only after a seven-day baseline exists", () => {
    const points = Array.from({ length: 8 }, (_, index) => ({
      day: `2026-12-${String(index + 1).padStart(2, "0")}`,
      income: 1_000_000n,
      expense: index === 7 ? 2_000_000n : 100_000n,
    }));
    const anomalies = detectExpenseAnomalies(points);
    expect(anomalies).toHaveLength(1);
    expect(anomalies[0].day).toBe("2026-12-08");
    expect(anomalies[0].baselineMedianMinor).toBe(100_000n);
    expect(anomalies[0].baselineDays).toBe(7);
  });

  it("does not flag normal variation or first-time spending against a zero baseline", () => {
    const points = Array.from({ length: 8 }, (_, index) => ({
      day: `2026-12-${String(index + 1).padStart(2, "0")}`,
      income: 0n,
      expense: index < 7 ? 0n : 500_000n,
    }));
    expect(detectExpenseAnomalies(points)).toEqual([]);
  });

  it("uses the rolling seven-day window and can detect a later spike", () => {
    const expenses = [100n, 100n, 100n, 100n, 100n, 100n, 100n, 120n, 120n, 120n, 120n, 120n, 120n, 120n, 900n];
    const points = expenses.map((expense, index) => ({
      day: `2026-12-${String(index + 1).padStart(2, "0")}`,
      income: 1_000n,
      expense,
    }));
    expect(detectExpenseAnomalies(points).map(item => item.day)).toEqual(["2026-12-15"]);
  });

});