import { describe, expect, it } from "vitest";
import { escapeCsvCell, toCsv } from "./csv";

describe("CSV export", () => {
  it("quotes commas, quotes and line breaks", () => {
    expect(escapeCsvCell('Shop, "Central"')).toBe('"Shop, ""Central"""');
    expect(escapeCsvCell("two\nlines")).toBe('"two\nlines"');
  });
  it("neutralizes spreadsheet formula injection in text", () => {
    expect(escapeCsvCell("=HYPERLINK(\"https://bad.example\")")).toBe('"\'=HYPERLINK(""https://bad.example"")"');
    expect(escapeCsvCell("  +SUM(A1:A2)")).toBe('"\'  +SUM(A1:A2)"');
    expect(escapeCsvCell("-1200")).toBe('"\'-1200"');
  });
  it("keeps integer minor units exact", () => {
    expect(escapeCsvCell(900719925474099312345n)).toBe('"900719925474099312345"');
    expect(toCsv([["kind", "amount_minor"], ["income", 1200n]])).toBe('"kind","amount_minor"\r\n"income","1200"');
  });
});
