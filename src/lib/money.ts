export type CurrencyCode = "IDR" | "JPY" | "USD";

const FRACTION_DIGITS: Record<CurrencyCode, number> = {
  IDR: 0,
  JPY: 0,
  USD: 2,
};

/** Parse a plain decimal amount into integer minor units without floating-point math. */
export function parseMoney(input: string, currency: CurrencyCode): bigint {
  const value = input.trim();
  const match = /^(0|[1-9]\d*)(?:\.(\d+))?$/.exec(value);
  if (!match) throw new Error("Enter a valid positive decimal amount.");

  const fractionDigits = FRACTION_DIGITS[currency];
  const fraction = match[2] ?? "";
  if (fraction.length > fractionDigits) {
    throw new Error(`${currency} supports at most ${fractionDigits} decimal places.`);
  }

  const scale = 10n ** BigInt(fractionDigits);
  const whole = BigInt(match[1]);
  const fractional = BigInt((fraction + "0".repeat(fractionDigits)).slice(0, fractionDigits) || "0");
  const amount = whole * scale + fractional;
  if (amount <= 0n) throw new Error("Amount must be greater than zero.");
  return amount;
}

export function formatMoney(minorUnits: bigint, currency: CurrencyCode): string {
  const digits = FRACTION_DIGITS[currency];
  const scale = 10n ** BigInt(digits);
  const whole = minorUnits / scale;
  const fraction = minorUnits % scale;
  const formattedWhole = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(whole);
  if (digits === 0) return `${currency} ${formattedWhole}`;
  return `${currency} ${formattedWhole},${fraction.toString().padStart(digits, "0")}`;
}

export function signedBalance(entries: readonly bigint[]): bigint {
  return entries.reduce((total, entry) => total + entry, 0n);
}
