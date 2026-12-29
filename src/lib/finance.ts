import type { CurrencyCode } from "./money";

export type CashflowKind = "income" | "expense" | "transfer" | "reversal";
export type CashflowRecord = { kind: CashflowKind; currency: CurrencyCode; amount_minor: number | string; transaction_count?: number | string };
export type CurrencyCashflow = { income: bigint; expense: bigint; net: bigint; incomeCount: number; expenseCount: number };

export function summarizeCashflow(records: readonly CashflowRecord[]) {
  const result: Record<CurrencyCode, CurrencyCashflow> = {
    IDR: { income: 0n, expense: 0n, net: 0n, incomeCount: 0, expenseCount: 0 },
    JPY: { income: 0n, expense: 0n, net: 0n, incomeCount: 0, expenseCount: 0 },
    USD: { income: 0n, expense: 0n, net: 0n, incomeCount: 0, expenseCount: 0 },
  };
  for (const row of records) {
    const amount = BigInt(row.amount_minor);
    const count = Number(row.transaction_count ?? 1);
    const bucket = result[row.currency];
    if (row.kind === "income") { bucket.income += amount; bucket.net += amount; bucket.incomeCount += count; }
    if (row.kind === "expense") { bucket.expense += amount; bucket.net -= amount; bucket.expenseCount += count; }
  }
  return result;
}

export function budgetUsagePercent(spent: bigint, limit: bigint): number {
  if (limit <= 0n || spent <= 0n) return 0;
  return Number((spent * 10_000n) / limit) / 100;
}

export function localDateInputValue(date = new Date()): string {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

export function localDayStartIso(day: string): string {
  return new Date(day + "T00:00:00").toISOString();
}

export function localDayEndIso(day: string): string {
  return new Date(day + "T23:59:59.999").toISOString();
}

export function periodEndDate(start: string, period: "weekly" | "monthly" | "yearly"): string {
  const date = new Date(start + "T00:00:00.000Z");
  if (Number.isNaN(date.getTime())) throw new Error("Tanggal awal tidak valid.");
  if (period === "weekly") date.setUTCDate(date.getUTCDate() + 6);
  if (period === "monthly") date.setUTCMonth(date.getUTCMonth() + 1, 0);
  if (period === "yearly") date.setUTCFullYear(date.getUTCFullYear() + 1, 0, 0);
  return date.toISOString().slice(0, 10);
}
