import { EXPENSE_CATEGORIES, type ExpenseCategory, type InvoiceStatus } from "@/lib/invoices";

/** Invoice list filters, read from the URL so a filtered view can be bookmarked or exported. */
export type InvoiceFilters = {
  q?: string;
  status?: InvoiceStatus | "open";
  category?: ExpenseCategory;
  vehicle?: string;
  review?: boolean;
  from?: string;
  to?: string;
};

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function parseInvoiceFilters(sp: Record<string, string | string[] | undefined>): InvoiceFilters {
  const one = (k: string) => {
    const v = sp[k];
    return (Array.isArray(v) ? v[0] : v)?.trim() || undefined;
  };
  const f: InvoiceFilters = {};
  const q = one("q");
  if (q) f.q = q.slice(0, 80);
  const status = one("status");
  if (status && ["open", "unpaid", "paid", "void"].includes(status)) f.status = status as InvoiceFilters["status"];
  const category = one("category");
  if (category && (EXPENSE_CATEGORIES as readonly string[]).includes(category)) f.category = category as ExpenseCategory;
  const vehicle = one("vehicle");
  if (vehicle && UUID.test(vehicle)) f.vehicle = vehicle;
  if (one("review") === "1") f.review = true;
  const from = one("from");
  if (from && ISO.test(from)) f.from = from;
  const to = one("to");
  if (to && ISO.test(to)) f.to = to;
  return f;
}

/** Back to a query string (for the CSV link and "clear" links). */
export function filtersToQuery(f: InvoiceFilters): string {
  const p = new URLSearchParams();
  if (f.q) p.set("q", f.q);
  if (f.status) p.set("status", f.status);
  if (f.category) p.set("category", f.category);
  if (f.vehicle) p.set("vehicle", f.vehicle);
  if (f.review) p.set("review", "1");
  if (f.from) p.set("from", f.from);
  if (f.to) p.set("to", f.to);
  const s = p.toString();
  return s ? `?${s}` : "";
}

/** Text search for PostgREST `or=`: escapes the characters that would change the filter's meaning. */
export function searchPattern(q: string): string {
  const cleaned = q.replace(/[,()*%_\\:"]/g, " ").replace(/\s+/g, " ").trim();
  return `%${cleaned}%`;
}

export const hasFilters = (f: InvoiceFilters) => Object.keys(f).length > 0;
