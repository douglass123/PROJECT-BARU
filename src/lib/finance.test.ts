import { describe, expect, it } from "vitest";
import { budgetUsagePercent, periodEndDate, summarizeCashflow } from "./finance";

describe("finance summaries", () => {
  it("keeps cashflow separated by currency and excludes transfers", () => {
    const summary = summarizeCashflow([
      { kind: "income", currency: "IDR", amount_minor: "500000", transaction_count: 2 },
      { kind: "expense", currency: "IDR", amount_minor: "125000" },
      { kind: "transfer", currency: "IDR", amount_minor: "100000" },
      { kind: "income", currency: "USD", amount_minor: "1234" },
    ]);
    expect(summary.IDR.net).toBe(375000n);
    expect(summary.IDR.incomeCount).toBe(2);
    expect(summary.IDR.expenseCount).toBe(1);
    expect(summary.USD.net).toBe(1234n);
    expect(summary.JPY.net).toBe(0n);
  });
  it("calculates budget usage with integer arithmetic", () => {
    expect(budgetUsagePercent(250n, 1000n)).toBe(25);
    expect(budgetUsagePercent(1250n, 1000n)).toBe(125);
    expect(budgetUsagePercent(10n, 0n)).toBe(0);
  });
  it("calculates period end dates", () => {
    expect(periodEndDate("2026-12-01", "weekly")).toBe("2026-12-07");
    expect(periodEndDate("2026-12-01", "monthly")).toBe("2026-12-31");
    expect(periodEndDate("2026-01-01", "yearly")).toBe("2026-12-31");
  });
});
