import { describe, expect, it } from "vitest";
import { splitAllocation } from "./allocation";

describe("splitAllocation", () => {
  it("splits a normal amount and conserves every minor unit", () => {
    const result = splitAllocation(1_000_000n);
    expect(result).toEqual({ primary: 500_000n, secondary: 200_000n, tertiary: 300_000n });
    expect(result.primary + result.secondary + result.tertiary).toBe(1_000_000n);
  });

  it("keeps rounding remainder in the tertiary bucket", () => {
    const result = splitAllocation(7n);
    expect(result).toEqual({ primary: 3n, secondary: 1n, tertiary: 3n });
    expect(result.primary + result.secondary + result.tertiary).toBe(7n);
  });

  it("returns zero buckets for zero income", () => {
    expect(splitAllocation(0n)).toEqual({ primary: 0n, secondary: 0n, tertiary: 0n });
  });

  it("rejects negative income", () => {
    expect(() => splitAllocation(-1n)).toThrow(RangeError);
  });
});
