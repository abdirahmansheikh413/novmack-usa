import { describe, expect, it } from "vitest";
import { byCategory, byMonth, byVehicle, monthsBetween, normalizeRollup, percent, resolveRange, summarize, type RollupRow } from "@/lib/expenses";
import { csvField, csvMoney, toCsv } from "@/lib/csv";
import { dueLabel, lineAmount, sumLines } from "@/lib/invoices";
import { filtersToQuery, parseInvoiceFilters, searchPattern } from "@/lib/invoice-filters";
import { invoiceSchema, receiptSchema } from "@/lib/validation/invoices";

const row = (r: Partial<RollupRow>): RollupRow => ({
  month: "2026-01-01",
  vehicle_id: "v1",
  category: "repair",
  kind: "invoice",
  status: "paid",
  invoices: 1,
  labor_cents: 0,
  parts_cents: 0,
  other_cents: 0,
  tax_cents: 0,
  total_cents: 0,
  ...r,
});

describe("date ranges", () => {
  const today = "2026-12-15";
  it("defaults to the last 12 months including this one", () => {
    expect(resolveRange({}, today)).toMatchObject({ key: "12m", from: "2026-01-01", to: today });
  });
  it("handles presets across a year boundary", () => {
    expect(resolveRange({ range: "3m" }, "2026-02-10")).toMatchObject({ from: "2025-12-01", to: "2026-02-10" });
    expect(resolveRange({ range: "ytd" }, today).from).toBe("2026-01-01");
    expect(resolveRange({ range: "this-month" }, today).from).toBe("2026-12-01");
  });
  it("uses custom dates, swaps them if reversed, and caps at five years", () => {
    expect(resolveRange({ range: "custom", from: "2026-03-01", to: "2026-01-01" }, today)).toMatchObject({ key: "custom", from: "2026-01-01", to: "2026-03-01" });
    expect(resolveRange({ range: "custom", from: "1990-01-01", to: "2026-06-30" }, today).from).toBe("2021-07-01");
  });
  it("treats edited dates under a preset as custom, and ignores junk", () => {
    expect(resolveRange({ range: "12m", from: "2026-05-01", to: "2026-05-31" }, today).key).toBe("custom");
    expect(resolveRange({ range: "12m", from: "2026-01-01", to: today }, today).key).toBe("12m");
    expect(resolveRange({ range: "nope", from: "x", to: "y" }, today).key).toBe("12m");
  });
  it("lists every month in the range", () => {
    expect(monthsBetween("2025-11-15", "2026-02-03")).toEqual(["2025-11-01", "2025-12-01", "2026-01-01", "2026-02-01"]);
  });
});

describe("expense totals", () => {
  const rows = [
    row({ labor_cents: 10_000, parts_cents: 5_000, tax_cents: 500, total_cents: 15_500 }),
    row({ month: "2026-02-01", vehicle_id: "v2", category: "maintenance", status: "unpaid", labor_cents: 2_000, total_cents: 2_000 }),
    row({ month: "2026-02-01", vehicle_id: null, category: "fuel", kind: "receipt", invoices: 2, other_cents: 8_000, total_cents: 8_000 }),
  ];
  it("adds up paid, outstanding, labor, parts and counts", () => {
    expect(summarize(rows)).toEqual({ total: 25_500, paid: 23_500, outstanding: 2_000, labor: 12_000, parts: 5_000, other: 8_000, tax: 500, invoices: 2, receipts: 2 });
  });
  it("fills empty months with zero", () => {
    const m = byMonth(rows, ["2025-12-01", "2026-01-01", "2026-02-01"]);
    expect(m.map((x) => x.total)).toEqual([0, 15_500, 10_000]);
    expect(m[2].fuel).toBe(8_000);
  });
  it("ranks vehicles by spend, with unlinked spending grouped", () => {
    expect(byVehicle(rows).map((v) => [v.vehicleId, v.total])).toEqual([
      ["v1", 15_500],
      [null, 8_000],
      ["v2", 2_000],
    ]);
  });
  it("lists categories that have spending, biggest first", () => {
    expect(byCategory(rows).map((c) => c.category)).toEqual(["repair", "fuel", "maintenance"]);
  });
  it("percent never divides by zero", () => {
    expect(percent(1, 0)).toBe(0);
    expect(percent(1, 3)).toBe(33);
  });
  it("normalises bigint strings from the database", () => {
    expect(normalizeRollup([{ month: "2026-01-01", vehicle_id: null, category: "repair", kind: "invoice", status: "paid", invoices: "3", total_cents: "1500" }])[0]).toMatchObject({ invoices: 3, total_cents: 1500, labor_cents: 0 });
  });
});

describe("line items and due dates", () => {
  it("rounds line amounts like the database", () => {
    expect(lineAmount(2.5, 12_000)).toBe(30_000);
    expect(lineAmount(0.33, 1_001)).toBe(330);
    expect(sumLines([{ kind: "labor", quantity: 1.5, unitPriceCents: 9_999 }, { kind: "parts", quantity: 2, unitPriceCents: 150 }])).toEqual({ labor: 14_999, parts: 300, other: 0 });
  });
  it("says when an unpaid invoice is due or overdue", () => {
    expect(dueLabel("unpaid", "2026-12-10", "2026-12-15")).toEqual({ text: "Overdue by 5 days", overdue: true });
    expect(dueLabel("unpaid", "2026-12-16", "2026-12-15")?.text).toBe("Due in 1 day");
    expect(dueLabel("paid", "2026-12-10", "2026-12-15")).toBeNull();
  });
});

describe("CSV", () => {
  it("quotes commas, quotes and newlines", () => {
    expect(csvField('Joe\'s "Best", Inc')).toBe('"Joe\'s ""Best"", Inc"');
    expect(csvField("two\nlines")).toBe('"two\nlines"');
    expect(csvField(null)).toBe("");
  });
  it("defuses spreadsheet formulas in text", () => {
    expect(csvField("=HYPERLINK(\"http://x\")")).toBe("\"'=HYPERLINK(\"\"http://x\"\")\"");
    expect(csvField("+1 555")).toBe("'+1 555");
    expect(csvField("-5")).toBe("'-5");
    // Numbers stay numbers.
    expect(csvField(-5)).toBe("-5");
  });
  it("writes money without symbols and starts with a BOM", () => {
    expect(csvMoney(123456)).toBe("1234.56");
    expect(csvMoney(5)).toBe("0.05");
    expect(toCsv(["a", "b"], [[1, "x"]])).toBe("﻿a,b\r\n1,x\r\n");
  });
});

describe("invoice filters", () => {
  it("keeps only valid values", () => {
    expect(parseInvoiceFilters({ status: "paid", category: "fuel", vehicle: "not-a-uuid", from: "2026-01-01", to: "bad", review: "1", q: "  shop " })).toEqual({
      status: "paid",
      category: "fuel",
      from: "2026-01-01",
      review: true,
      q: "shop",
    });
    expect(parseInvoiceFilters({ status: "deleted", category: "boats" })).toEqual({});
  });
  it("round-trips to a query string", () => {
    expect(filtersToQuery({ status: "unpaid", review: true })).toBe("?status=unpaid&review=1");
    expect(filtersToQuery({})).toBe("");
  });
  it("strips characters that would change the search filter", () => {
    expect(searchPattern("a,b)or(c%_")).toBe("%a b or c%");
  });
});

describe("invoice validation", () => {
  const base = { category: "repair", vendorId: "", vendorName: "Shop", invoiceDate: "2026-01-10", labor: "100", status: "unpaid" };
  it("accepts a simple invoice and converts dollars to cents", () => {
    const r = invoiceSchema.parse(base);
    expect(r).toMatchObject({ labor: 10_000, vendorId: null, items: [], confirmDuplicate: false });
  });
  it("needs a vendor, an amount, and sensible dates", () => {
    expect(invoiceSchema.safeParse({ ...base, vendorName: "" }).success).toBe(false);
    expect(invoiceSchema.safeParse({ ...base, labor: "" }).success).toBe(false);
    expect(invoiceSchema.safeParse({ ...base, dueOn: "2026-01-01" }).success).toBe(false);
    expect(invoiceSchema.safeParse({ ...base, invoiceDate: "2999-01-01" }).success).toBe(false);
    expect(invoiceSchema.safeParse({ ...base, labor: "12.345" }).success).toBe(false);
  });
  it("parses line items from JSON and reports the bad line", () => {
    const ok = invoiceSchema.parse({ ...base, labor: "", items: JSON.stringify([{ kind: "parts", description: "Filter", quantity: "2", unitPrice: "19.99" }]) });
    expect(ok.items).toEqual([{ kind: "parts", description: "Filter", quantity: 2, unitPriceCents: 1_999 }]);
    const bad = invoiceSchema.safeParse({ ...base, items: JSON.stringify([{ kind: "parts", description: "A", quantity: 1, unitPrice: "1" }, { kind: "parts", description: "", quantity: 1, unitPrice: "1" }]) });
    expect(bad.success).toBe(false);
    expect(bad.error?.issues[0].message).toMatch(/^Line 2/);
    expect(invoiceSchema.safeParse({ ...base, items: "{not json" }).success).toBe(false);
  });
  it("checks driver receipts", () => {
    const r = { vehicleId: "11111111-1111-4111-8111-111111111111", merchant: "Fuel Stop", date: "2026-01-10", amount: "84.20", category: "fuel" };
    expect(receiptSchema.parse(r).amount).toBe(8_420);
    expect(receiptSchema.safeParse({ ...r, amount: "0" }).success).toBe(false);
    expect(receiptSchema.safeParse({ ...r, amount: "200000" }).success).toBe(false);
    expect(receiptSchema.safeParse({ ...r, category: "maintenance" }).success).toBe(false);
  });
});
