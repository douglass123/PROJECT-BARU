export type BudgetPlanningStatus = "upcoming" | "ended" | "on-track" | "watch" | "critical" | "exceeded";
export type BudgetPlanning = {
  status: BudgetPlanningStatus;
  usagePct: number;
  elapsedPct: number | null;
  projectedSpendMinor: bigint | null;
  remainingMinor: bigint;
  daysRemaining: number | null;
  paceLabel: string;
};

export type GoalPaceStatus = "achieved" | "overdue" | "on-track" | "behind" | "no-deadline";
export type GoalPace = {
  status: GoalPaceStatus;
  progressPct: number;
  remainingMinor: bigint;
  daysRemaining: number | null;
  requiredDailyMinor: bigint | null;
  requiredWeeklyMinor: bigint | null;
};

function parseDay(day: string): number | null {
  const value = new Date(day + "T00:00:00.000Z").getTime();
  return Number.isFinite(value) ? value : null;
}
const DAY_MS = 86_400_000;
const clampPct = (value: number) => Math.max(0, Math.min(100, value));

export function analyzeBudgetPlanning(input: {
  spentMinor: bigint;
  limitMinor: bigint;
  startsOn: string;
  endsOn: string | null;
  today: string;
}): BudgetPlanning {
  const { spentMinor, limitMinor, startsOn, endsOn, today } = input;
  const start = parseDay(startsOn);
  const now = parseDay(today);
  const end = endsOn ? parseDay(endsOn) : null;
  const usagePct = limitMinor > 0n ? Number((spentMinor > 0n ? spentMinor : 0n) * 10_000n / limitMinor) / 100 : 0;
  const remainingMinor = limitMinor > spentMinor ? limitMinor - spentMinor : 0n;
  if (start === null || now === null || (endsOn && end === null) || limitMinor <= 0n) {
    return { status: "on-track", usagePct, elapsedPct: null, projectedSpendMinor: null, remainingMinor, daysRemaining: null, paceLabel: "Periksa tanggal dan batas anggaran" };
  }
  if (now < start) return { status: "upcoming", usagePct, elapsedPct: 0, projectedSpendMinor: null, remainingMinor, daysRemaining: end === null ? null : Math.max(0, Math.ceil((end - now) / DAY_MS)), paceLabel: "Periode belum dimulai" };
  if (end !== null && now > end) return { status: "ended", usagePct, elapsedPct: 100, projectedSpendMinor: null, remainingMinor, daysRemaining: 0, paceLabel: "Periode anggaran telah berakhir" };

  const totalDays = end === null ? null : Math.max(1, Math.floor((end - start) / DAY_MS) + 1);
  const elapsedDays = totalDays === null ? null : Math.min(totalDays, Math.max(1, Math.floor((now - start) / DAY_MS) + 1));
  const elapsedPct = totalDays !== null && elapsedDays !== null ? Number((BigInt(elapsedDays) * 10_000n) / BigInt(totalDays)) / 100 : null;
  const projectedSpendMinor = elapsedDays !== null && totalDays !== null
    ? (spentMinor * BigInt(totalDays) + BigInt(elapsedDays) / 2n) / BigInt(elapsedDays)
    : null;
  const daysRemaining = end === null ? null : Math.max(0, Math.floor((end - now) / DAY_MS));
  let status: BudgetPlanningStatus = "on-track";
  if (spentMinor > limitMinor) status = "exceeded";
  else if (usagePct >= 85) status = "critical";
  else if (usagePct >= 70) status = "watch";
  const paceLabel = projectedSpendMinor === null
    ? "Pantau penggunaan anggaran"
    : projectedSpendMinor > limitMinor
      ? "Jika laju ini berlanjut, batas berisiko terlampaui"
      : "Proyeksi akhir periode masih dalam batas";
  return { status, usagePct, elapsedPct, projectedSpendMinor, remainingMinor, daysRemaining, paceLabel };
}

export function analyzeGoalPace(input: {
  savedMinor: bigint;
  targetMinor: bigint;
  targetDate: string | null;
  today: string;
}): GoalPace {
  const { savedMinor, targetMinor, targetDate, today } = input;
  const safeSaved = savedMinor > 0n ? savedMinor : 0n;
  const remainingMinor = targetMinor > safeSaved ? targetMinor - safeSaved : 0n;
  const progressPct = targetMinor > 0n ? clampPct(Number(safeSaved * 10_000n / targetMinor) / 100) : 0;
  if (remainingMinor === 0n) return { status: "achieved", progressPct, remainingMinor, daysRemaining: 0, requiredDailyMinor: 0n, requiredWeeklyMinor: 0n };
  if (!targetDate) return { status: "no-deadline", progressPct, remainingMinor, daysRemaining: null, requiredDailyMinor: null, requiredWeeklyMinor: null };
  const target = parseDay(targetDate);
  const now = parseDay(today);
  if (target === null || now === null) return { status: "no-deadline", progressPct, remainingMinor, daysRemaining: null, requiredDailyMinor: null, requiredWeeklyMinor: null };
  const daysRemaining = Math.ceil((target - now) / DAY_MS);
  if (daysRemaining <= 0) return { status: "overdue", progressPct, remainingMinor, daysRemaining: 0, requiredDailyMinor: null, requiredWeeklyMinor: null };
  const requiredDailyMinor = (remainingMinor + BigInt(daysRemaining) - 1n) / BigInt(daysRemaining);
  const requiredWeeklyMinor = (remainingMinor * 7n + BigInt(daysRemaining) - 1n) / BigInt(daysRemaining);
  return { status: "on-track", progressPct, remainingMinor, daysRemaining, requiredDailyMinor, requiredWeeklyMinor };
}
