import type { Database } from "@/types/database";

export type MaintenanceCategory = Database["public"]["Enums"]["maintenance_category"];

export const MAINTENANCE_CATEGORIES: MaintenanceCategory[] = ["oil_change", "tires", "inspection", "engine_service", "custom"];
export const MAINTENANCE_LABELS: Record<MaintenanceCategory, string> = {
  oil_change: "Oil change",
  tires: "Tires",
  inspection: "Inspection",
  engine_service: "Engine service",
  custom: "Custom",
};

export const DUE_SOON_MILES = 1000;
export const DUE_SOON_DAYS = 14;

export type DueState = "overdue" | "due_soon" | "ok";
export type Due = { state: DueState; milesLeft: number | null; daysLeft: number | null };

export const DUE_LABELS: Record<DueState, string> = { overdue: "Overdue", due_soon: "Due soon", ok: "On track" };
export const DUE_TONE: Record<DueState, string> = {
  overdue: "bg-destructive/12 text-[oklch(0.45_0.18_27)] dark:text-[oklch(0.8_0.12_22)]",
  due_soon: "bg-warning/20 text-[oklch(0.45_0.12_70)] dark:text-warning",
  ok: "bg-success/15 text-[oklch(0.42_0.12_155)] dark:text-success",
};

/** Whole days from `today` to `date` (both YYYY-MM-DD), ignoring time zones. */
export function daysBetween(today: string, date: string): number {
  const a = Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 1, +today.slice(8, 10));
  const b = Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10));
  return Math.round((b - a) / 86_400_000);
}

/**
 * A schedule is due by whichever limit (miles or date) comes first.
 * Overdue once either is reached; due soon within 1,000 miles or 14 days.
 */
export function dueState(s: { next_due_miles: number | null; next_due_on: string | null }, odometer: number, today: string): Due {
  const milesLeft = s.next_due_miles === null ? null : s.next_due_miles - odometer;
  const daysLeft = s.next_due_on === null ? null : daysBetween(today, s.next_due_on);
  const overdue = (milesLeft !== null && milesLeft <= 0) || (daysLeft !== null && daysLeft < 0);
  const soon = (milesLeft !== null && milesLeft <= DUE_SOON_MILES) || (daysLeft !== null && daysLeft <= DUE_SOON_DAYS);
  return { state: overdue ? "overdue" : soon ? "due_soon" : "ok", milesLeft, daysLeft };
}

export function describeDue(d: Due): string {
  const parts: string[] = [];
  if (d.milesLeft !== null) parts.push(d.milesLeft === 0 ? "due now" : d.milesLeft < 0 ? `${Math.abs(d.milesLeft).toLocaleString("en-US")} mi over` : `in ${d.milesLeft.toLocaleString("en-US")} mi`);
  if (d.daysLeft !== null) parts.push(d.daysLeft < 0 ? `${Math.abs(d.daysLeft)} days late` : d.daysLeft === 0 ? "today" : `in ${d.daysLeft} days`);
  return parts.join(" or ");
}

export const scheduleName = (s: { category: MaintenanceCategory; custom_label: string | null }) =>
  s.category === "custom" ? (s.custom_label ?? "Custom") : MAINTENANCE_LABELS[s.category];

/** Today's date as YYYY-MM-DD in US Central time (where most customers run), for due calculations. */
export function todayISO(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago" }).format(new Date());
}
