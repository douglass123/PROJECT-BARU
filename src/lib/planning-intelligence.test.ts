import { describe, expect, it } from "vitest";
import { analyzeBudgetPlanning, analyzeGoalPace } from "./planning-intelligence";

describe("budget planning intelligence", () => {
  it("projects spend from elapsed days without floating point currency math", () => {
    const result = analyzeBudgetPlanning({ spentMinor: 300n, limitMinor: 1000n, startsOn: "2026-12-01", endsOn: "2026-12-10", today: "2026-12-03" });
    expect(result.elapsedPct).toBe(30);
    expect(result.projectedSpendMinor).toBe(1000n);
    expect(result.status).toBe("on-track");
  });
  it("flags threshold bands and exceeded budgets", () => {
    expect(analyzeBudgetPlanning({ spentMinor: 700n, limitMinor: 1000n, startsOn: "2026-12-01", endsOn: "2026-12-31", today: "2026-12-10" }).status).toBe("watch");
    expect(analyzeBudgetPlanning({ spentMinor: 850n, limitMinor: 1000n, startsOn: "2026-12-01", endsOn: "2026-12-31", today: "2026-12-10" }).status).toBe("critical");
    expect(analyzeBudgetPlanning({ spentMinor: 1100n, limitMinor: 1000n, startsOn: "2026-12-01", endsOn: "2026-12-31", today: "2026-12-10" }).status).toBe("exceeded");
  });
  it("does not project upcoming or completed periods", () => {
    expect(analyzeBudgetPlanning({ spentMinor: 0n, limitMinor: 1000n, startsOn: "2027-01-01", endsOn: "2027-01-31", today: "2026-12-30" }).status).toBe("upcoming");
    expect(analyzeBudgetPlanning({ spentMinor: 1000n, limitMinor: 1000n, startsOn: "2026-11-01", endsOn: "2026-11-30", today: "2026-12-01" }).status).toBe("ended");
  });
  it("handles invalid and zero budget limits safely", () => {
    const result = analyzeBudgetPlanning({ spentMinor: 20n, limitMinor: 0n, startsOn: "bad", endsOn: null, today: "2026-12-30" });
    expect(result.projectedSpendMinor).toBeNull();
    expect(Number.isFinite(result.usagePct)).toBe(true);
  });
});

describe("savings goal pace", () => {
  it("calculates required daily and weekly savings", () => {
    const result = analyzeGoalPace({ savedMinor: 250n, targetMinor: 1000n, targetDate: "2027-01-09", today: "2026-12-30" });
    expect(result.remainingMinor).toBe(750n);
    expect(result.daysRemaining).toBe(10);
    expect(result.requiredDailyMinor).toBe(75n);
    expect(result.requiredWeeklyMinor).toBe(525n);
  });
  it("marks completed and overdue goals", () => {
    expect(analyzeGoalPace({ savedMinor: 1000n, targetMinor: 1000n, targetDate: "2026-12-01", today: "2026-12-30" }).status).toBe("achieved");
    expect(analyzeGoalPace({ savedMinor: 100n, targetMinor: 1000n, targetDate: "2026-12-29", today: "2026-12-30" }).status).toBe("overdue");
  });
  it("does not invent a pace without a deadline", () => {
    const result = analyzeGoalPace({ savedMinor: 100n, targetMinor: 1000n, targetDate: null, today: "2026-12-30" });
    expect(result.status).toBe("no-deadline");
    expect(result.requiredDailyMinor).toBeNull();
  });
  it("clamps negative saved totals and completed progress safely", () => {
    const result = analyzeGoalPace({ savedMinor: -100n, targetMinor: 1000n, targetDate: "2027-01-09", today: "2026-12-30" });
    expect(result.progressPct).toBe(0);
    expect(result.remainingMinor).toBe(1000n);
  });
});
