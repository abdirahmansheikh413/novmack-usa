import { EXPENSE_CATEGORIES, type ExpenseCategory, type InvoiceKind, type InvoiceStatus } from "@/lib/invoices";

/**
 * Expense figures. The database returns grouped rows from expense_rollup() (one row per month,
 * vehicle, category, kind and status); everything here only adds those rows up, so every number on
 * screen traces back to invoice rows. All amounts are integer cents.
 */
export type RollupRow = {
  month: string;
  vehicle_id: string | null;
  category: ExpenseCategory;
  kind: InvoiceKind;
  status: InvoiceStatus;
  invoices: number;
  labor_cents: number;
  parts_cents: number;
  other_cents: number;
  tax_cents: number;
  total_cents: number;
};

// ───────────── Date ranges ─────────────
export const RANGE_PRESETS = {
  "this-month": "This month",
  "3m": "Last 3 months",
  "6m": "Last 6 months",
  "12m": "Last 12 months",
  ytd: "Year to date",
  custom: "Custom dates",
} as const;
export type RangeKey = keyof typeof RANGE_PRESETS;
export type DateRange = { key: RangeKey; from: string; to: string; label: string };

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const firstOfMonth = (iso: string, back = 0) => {
  const [y, m] = iso.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 - back, 1));
  return d.toISOString().slice(0, 10);
};
const validDate = (s: string | undefined): s is string => Boolean(s && ISO.test(s) && !Number.isNaN(Date.parse(s)));

/** Turns ?range=&from=&to= into a concrete range. Defaults to the last 12 months (including this one). */
export function resolveRange(params: { range?: string; from?: string; to?: string }, today: string, fallback: RangeKey = "12m"): DateRange {
  let key = (params.range && params.range in RANGE_PRESETS ? params.range : fallback) as RangeKey;
  // Someone who edits the dates but leaves a preset selected means "these dates".
  if (key !== "custom" && validDate(params.from) && validDate(params.to)) {
    const preset = resolveRange({ range: key }, today, fallback);
    if (preset.from !== params.from || preset.to !== params.to) key = "custom";
  }
  if (key === "custom" && validDate(params.from) && validDate(params.to)) {
    const [from, to] = params.from <= params.to ? [params.from, params.to] : [params.to, params.from];
    // Keep the chart readable and the query bounded: at most 5 years.
    const minFrom = firstOfMonth(to, 59);
    const f = from < minFrom ? minFrom : from;
    return { key, from: f, to, label: `${f} to ${to}` };
  }
  const k: RangeKey = key === "custom" ? fallback : key;
  const from =
    k === "this-month" ? firstOfMonth(today) : k === "3m" ? firstOfMonth(today, 2) : k === "6m" ? firstOfMonth(today, 5) : k === "ytd" ? `${today.slice(0, 4)}-01-01` : firstOfMonth(today, 11);
  return { key: k, from, to: today, label: RANGE_PRESETS[k] };
}

/** First day of every month the range touches, oldest first. */
export function monthsBetween(from: string, to: string): string[] {
  const out: string[] = [];
  let m = firstOfMonth(from);
  const end = firstOfMonth(to);
  while (m <= end && out.length < 120) {
    out.push(m);
    const [y, mo] = m.split("-").map(Number);
    m = new Date(Date.UTC(y, mo, 1)).toISOString().slice(0, 10);
  }
  return out;
}

export const monthLabel = (iso: string, withYear = false) =>
  new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", ...(withYear ? { year: "numeric" } : {}), timeZone: "UTC" });

// ───────────── Totals ─────────────
export type Totals = {
  total: number;
  paid: number;
  outstanding: number;
  labor: number;
  parts: number;
  other: number;
  tax: number;
  invoices: number;
  receipts: number;
};

export function summarize(rows: RollupRow[]): Totals {
  const t: Totals = { total: 0, paid: 0, outstanding: 0, labor: 0, parts: 0, other: 0, tax: 0, invoices: 0, receipts: 0 };
  for (const r of rows) {
    t.total += r.total_cents;
    if (r.status === "paid") t.paid += r.total_cents;
    if (r.status === "unpaid") t.outstanding += r.total_cents;
    t.labor += r.labor_cents;
    t.parts += r.parts_cents;
    t.other += r.other_cents;
    t.tax += r.tax_cents;
    if (r.kind === "receipt") t.receipts += r.invoices;
    else t.invoices += r.invoices;
  }
  return t;
}

export type MonthPoint = { month: string; label: string; total: number } & Record<ExpenseCategory, number>;

/** One point per month in the range (months with no spending are zero, not missing). */
export function byMonth(rows: RollupRow[], months: string[]): MonthPoint[] {
  const blank = () => Object.fromEntries(EXPENSE_CATEGORIES.map((c) => [c, 0])) as Record<ExpenseCategory, number>;
  const map = new Map<string, MonthPoint>(months.map((m) => [m, { month: m, label: monthLabel(m, months.length > 12 || m.slice(5, 7) === "01"), total: 0, ...blank() }]));
  for (const r of rows) {
    const p = map.get(r.month.slice(0, 10));
    if (!p) continue;
    p[r.category] += r.total_cents;
    p.total += r.total_cents;
  }
  return [...map.values()];
}

export type VehicleSpend = { vehicleId: string | null; total: number; labor: number; parts: number; other: number; tax: number; outstanding: number; count: number };

/** Spend per vehicle, biggest first. Invoices not linked to a vehicle are grouped under null. */
export function byVehicle(rows: RollupRow[]): VehicleSpend[] {
  const map = new Map<string | null, VehicleSpend>();
  for (const r of rows) {
    const v = map.get(r.vehicle_id) ?? { vehicleId: r.vehicle_id, total: 0, labor: 0, parts: 0, other: 0, tax: 0, outstanding: 0, count: 0 };
    v.total += r.total_cents;
    v.labor += r.labor_cents;
    v.parts += r.parts_cents;
    v.other += r.other_cents;
    v.tax += r.tax_cents;
    if (r.status === "unpaid") v.outstanding += r.total_cents;
    v.count += r.invoices;
    map.set(r.vehicle_id, v);
  }
  return [...map.values()].sort((a, b) => b.total - a.total || String(a.vehicleId).localeCompare(String(b.vehicleId)));
}

export function byCategory(rows: RollupRow[]): { category: ExpenseCategory; total: number; count: number }[] {
  return EXPENSE_CATEGORIES.map((category) => {
    const mine = rows.filter((r) => r.category === category);
    return { category, total: mine.reduce((s, r) => s + r.total_cents, 0), count: mine.reduce((s, r) => s + r.invoices, 0) };
  })
    .filter((c) => c.count > 0)
    .sort((a, b) => b.total - a.total);
}

/** Share of a whole as a whole-number percent; 0 when the whole is 0. */
export const percent = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

/** Rows from Supabase come back with bigint columns as numbers; normalise defensively. */
export function normalizeRollup(rows: unknown[] | null): RollupRow[] {
  return (rows ?? []).map((raw) => {
    const r = raw as Record<string, unknown>;
    const n = (k: string) => Number(r[k] ?? 0);
    return {
      month: String(r.month),
      vehicle_id: (r.vehicle_id as string | null) ?? null,
      category: r.category as ExpenseCategory,
      kind: r.kind as InvoiceKind,
      status: r.status as InvoiceStatus,
      invoices: n("invoices"),
      labor_cents: n("labor_cents"),
      parts_cents: n("parts_cents"),
      other_cents: n("other_cents"),
      tax_cents: n("tax_cents"),
      total_cents: n("total_cents"),
    };
  });
}
