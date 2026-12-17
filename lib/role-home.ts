/**
 * Pure helpers for the role home pages (owner, manager, accountant). No data access here, so
 * everything is unit tested. What each role may see is still decided by permissions.ts and RLS.
 */
import type { Role } from "@/lib/auth/permissions";
import type { ExpenseCategory } from "@/lib/invoices";

const iso = (d: Date) => d.toISOString().slice(0, 10);
const utc = (y: number, m: number, day: number) => new Date(Date.UTC(y, m, day));

export type MonthWindow = { thisFrom: string; thisTo: string; lastFrom: string; lastTo: string; lastSameDay: string };

/**
 * This month so far, and last month. `lastSameDay` is the same day of last month (clamped to its
 * length), so "this month so far" can be compared like for like with "last month by this date".
 */
export function monthWindow(today: string): MonthWindow {
  const [y, m, d] = today.split("-").map(Number);
  const thisFrom = iso(utc(y, m - 1, 1));
  const lastFrom = iso(utc(y, m - 2, 1));
  const lastEnd = utc(y, m - 1, 0); // day 0 = last day of the previous month
  const lastSameDay = iso(utc(y, m - 2, Math.min(d, lastEnd.getUTCDate())));
  return { thisFrom, thisTo: today, lastFrom, lastTo: iso(lastEnd), lastSameDay };
}

/** "Up 12% on last month", "Down 5%…", "Same as…", or a plain note when there's nothing to compare. */
export function compareText(current: number, previous: number, what = "last month by this date"): string {
  if (previous <= 0) return current > 0 ? `Nothing spent ${what}` : "No spending yet";
  const change = Math.round(((current - previous) / previous) * 100);
  if (change === 0) return `Same as ${what}`;
  return `${change > 0 ? "Up" : "Down"} ${Math.abs(change)}% on ${what}`;
}

export type DueBucket = "overdue" | "soon" | "later" | "no_date";

/** Which pile an unpaid invoice belongs in for the accountant. `soon` = due within `days` (default 14). */
export function dueBucket(dueOn: string | null, today: string, days = 14): DueBucket {
  if (!dueOn) return "no_date";
  const diff = Math.round((Date.parse(`${dueOn}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
  if (diff < 0) return "overdue";
  return diff <= days ? "soon" : "later";
}

/** Overdue first (oldest first), then due soon (soonest first); later and undated left out. */
export function invoicesToChase<T extends { due_on: string | null }>(rows: T[], today: string): (T & { bucket: "overdue" | "soon" })[] {
  return rows
    .map((r) => ({ ...r, bucket: dueBucket(r.due_on, today) }))
    .filter((r): r is T & { bucket: "overdue" | "soon" } => r.bucket === "overdue" || r.bucket === "soon")
    .sort((a, b) => (a.bucket === b.bucket ? a.due_on!.localeCompare(b.due_on!) : a.bucket === "overdue" ? -1 : 1));
}

/** Totals per category for one period, from expense_rollup rows. */
export function categoryTotals(rows: { category: ExpenseCategory; total_cents: number }[]): Partial<Record<ExpenseCategory, number>> {
  const out: Partial<Record<ExpenseCategory, number>> = {};
  for (const r of rows) out[r.category] = (out[r.category] ?? 0) + r.total_cents;
  return out;
}

/**
 * Sidebar order per role: each role's main tools first. Items the role can't use are still removed
 * by capability in the layout; this only orders what's left. Unknown hrefs keep their place at the end.
 */
export const NAV_ORDER: Record<Exclude<Role, "driver">, string[]> = {
  owner: ["/overview", "/repairs", "/expenses", "/invoices", "/fleet", "/drivers", "/maintenance", "/documents", "/settings"],
  manager: ["/overview", "/repairs", "/maintenance", "/fleet", "/drivers", "/documents", "/invoices", "/expenses", "/settings"],
  accountant: ["/overview", "/invoices", "/expenses", "/fleet", "/maintenance", "/documents", "/settings"],
};

export function orderNav<T extends { href: string }>(items: T[], role: Role): T[] {
  if (role === "driver") return items;
  const order = NAV_ORDER[role];
  const pos = (h: string) => {
    const i = order.indexOf(h);
    return i === -1 ? order.length : i;
  };
  return [...items].sort((a, b) => pos(a.href) - pos(b.href));
}

/** The one-line purpose shown under each role's welcome. */
export const HOME_PURPOSE: Record<Exclude<Role, "driver">, string> = {
  owner: "How the business is doing, and the decisions waiting on you.",
  manager: "What needs doing today across the fleet.",
  accountant: "Money to handle: receipts to review and invoices to pay.",
};
