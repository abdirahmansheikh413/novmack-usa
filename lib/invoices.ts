import type { Database } from "@/types/database";

export type InvoiceStatus = Database["public"]["Enums"]["invoice_status"];
export type InvoiceKind = Database["public"]["Enums"]["invoice_kind"];
export type ExpenseCategory = Database["public"]["Enums"]["expense_category"];
export type LineKind = "labor" | "parts" | "other";

export const EXPENSE_CATEGORIES = ["repair", "maintenance", "tires", "parts", "fuel", "other"] as const satisfies readonly ExpenseCategory[];

export const CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  repair: "Repair",
  maintenance: "Maintenance",
  tires: "Tires",
  parts: "Parts",
  fuel: "Fuel",
  other: "Other",
};

/** What drivers can pick when they send a receipt from the road. */
export const RECEIPT_CATEGORIES = ["fuel", "parts", "repair", "tires", "other"] as const satisfies readonly ExpenseCategory[];

export const STATUS_LABELS: Record<InvoiceStatus, string> = { unpaid: "Unpaid", paid: "Paid", void: "Void" };

export const STATUS_TONE: Record<InvoiceStatus, string> = {
  unpaid: "bg-warning/20 text-[oklch(0.45_0.12_70)] dark:text-warning",
  paid: "bg-success/15 text-[oklch(0.42_0.12_155)] dark:text-success",
  void: "bg-muted text-muted-foreground line-through",
};

export const LINE_KIND_LABELS: Record<LineKind, string> = { labor: "Labor", parts: "Parts", other: "Other" };

/** Files Invoice Cloud accepts. Same list and limit as the storage bucket. */
export const INVOICE_FILE_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"] as const;
export const INVOICE_FILE_ACCEPT = ".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp";

/** Line amount in cents, rounded the same way the database does (half away from zero). */
export function lineAmount(quantity: number, unitPriceCents: number): number {
  return Math.round(quantity * unitPriceCents);
}

export function sumLines(lines: { kind: LineKind; quantity: number; unitPriceCents: number }[]) {
  const out = { labor: 0, parts: 0, other: 0 };
  for (const l of lines) out[l.kind] += lineAmount(l.quantity, l.unitPriceCents);
  return out;
}

/** "Due in 5 days", "Overdue by 3 days", or null when there's no due date or it's settled. */
export function dueLabel(status: InvoiceStatus, dueOn: string | null, today: string): { text: string; overdue: boolean } | null {
  if (status !== "unpaid" || !dueOn) return null;
  const days = Math.round((Date.parse(dueOn) - Date.parse(today)) / 86_400_000);
  if (days < 0) return { text: `Overdue by ${-days} ${-days === 1 ? "day" : "days"}`, overdue: true };
  if (days === 0) return { text: "Due today", overdue: false };
  return { text: `Due in ${days} ${days === 1 ? "day" : "days"}`, overdue: false };
}

export const shortDate = (d: string) => new Date(`${d.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

/** Chart color per category: fixed slots, so a category keeps its color whatever is filtered. */
export const CATEGORY_COLOR: Record<ExpenseCategory, string> = {
  repair: "var(--series-1)",
  maintenance: "var(--series-2)",
  tires: "var(--series-3)",
  parts: "var(--series-4)",
  fuel: "var(--series-5)",
  other: "var(--series-6)",
};
