export type DailyFinancePoint = {
  day: string;
  income: bigint;
  expense: bigint;
};

export type FinancialIntelligence = {
  hasData: boolean;
  healthScore: number | null;
  savingsRatePct: number | null;
  expensePressurePct: number | null;
  expenseVolatilityPct: number | null;
  netMomentumPct: number | null;
  projected30DayNetMinor: bigint | null;
  observedDays: number;
};

const clamp = (value: number, min = 0, max = 100) => Math.max(min, Math.min(max, value));

function percentage(numerator: bigint, denominator: bigint): number | null {
  if (denominator <= 0n) return null;
  return Number((numerator * 10_000n) / denominator) / 100;
}

export function analyzeFinancialTrend(points: DailyFinancePoint[]): FinancialIntelligence {
  const ordered = [...points].sort((a, b) => a.day.localeCompare(b.day));
  const income = ordered.reduce((sum, point) => sum + point.income, 0n);
  const expense = ordered.reduce((sum, point) => sum + point.expense, 0n);
  const net = income - expense;
  const hasData = income > 0n || expense > 0n;

  if (!hasData) {
    return {
      hasData: false,
      healthScore: null,
      savingsRatePct: null,
      expensePressurePct: null,
      expenseVolatilityPct: null,
      netMomentumPct: null,
      projected30DayNetMinor: null,
      observedDays: ordered.length,
    };
  }

  const savingsRatePct = percentage(net, income);
  const expensePressurePct = percentage(expense, income);
  const dailyExpenses = ordered.map(point => Number(point.expense));
  const averageExpense = dailyExpenses.length
    ? dailyExpenses.reduce((sum, value) => sum + value, 0) / dailyExpenses.length
    : 0;
  const variance = dailyExpenses.length
    ? dailyExpenses.reduce((sum, value) => sum + (value - averageExpense) ** 2, 0) / dailyExpenses.length
    : 0;
  const expenseVolatilityPct = averageExpense > 0 ? (Math.sqrt(variance) / averageExpense) * 100 : null;

  const midpoint = Math.floor(ordered.length / 2);
  const previousNet = ordered.slice(0, midpoint).reduce((sum, point) => sum + point.income - point.expense, 0n);
  const recentNet = ordered.slice(midpoint).reduce((sum, point) => sum + point.income - point.expense, 0n);
  const netMomentumPct = midpoint > 0 && previousNet !== 0n
    ? Number(((recentNet - previousNet) * 10_000n) / (previousNet < 0n ? -previousNet : previousNet)) / 100
    : null;

  const scoreParts: Array<{ score: number; weight: number }> = [];
  if (savingsRatePct !== null) scoreParts.push({ score: clamp((savingsRatePct + 20) * 2), weight: 0.4 });
  if (expensePressurePct !== null) scoreParts.push({ score: clamp(100 - expensePressurePct), weight: 0.3 });
  if (expenseVolatilityPct !== null) scoreParts.push({ score: clamp(100 - expenseVolatilityPct * 0.4), weight: 0.15 });
  if (netMomentumPct !== null) scoreParts.push({ score: clamp(50 + netMomentumPct * 0.5), weight: 0.15 });
  const totalWeight = scoreParts.reduce((sum, part) => sum + part.weight, 0);
  const healthScore = income > 0n && totalWeight > 0
    ? Math.round(scoreParts.reduce((sum, part) => sum + part.score * part.weight, 0) / totalWeight)
    : null;

  const projected30DayNetMinor = ordered.length
    ? (net / BigInt(ordered.length)) * 30n
    : null;

  return {
    hasData,
    healthScore,
    savingsRatePct,
    expensePressurePct,
    expenseVolatilityPct,
    netMomentumPct,
    projected30DayNetMinor,
    observedDays: ordered.length,
  };
}
