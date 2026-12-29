export type AllocationSplit = {
  primary: bigint;
  secondary: bigint;
  tertiary: bigint;
};

/**
 * Starter 50/20/30 allocation framework.
 * All values are integer minor units; the tertiary bucket receives the
 * remainder so the split always conserves the original income exactly.
 */
export function splitAllocation(incomeMinor: bigint): AllocationSplit {
  if (incomeMinor < 0n) throw new RangeError("Income cannot be negative.");
  const primary = (incomeMinor * 50n) / 100n;
  const secondary = (incomeMinor * 20n) / 100n;
  const tertiary = incomeMinor - primary - secondary;
  return { primary, secondary, tertiary };
}
