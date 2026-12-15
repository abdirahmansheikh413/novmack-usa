import type { Database } from "@/types/database";

export type RepairStatus = Database["public"]["Enums"]["repair_status"];
export type RepairPriority = Database["public"]["Enums"]["repair_priority"];

export const REPAIR_STATUSES: RepairStatus[] = ["reported", "under_review", "awaiting_approval", "approved", "in_progress", "completed", "cancelled"];
export const OPEN_STATUSES: RepairStatus[] = ["reported", "under_review", "awaiting_approval", "approved", "in_progress"];

export const REPAIR_STATUS_LABELS: Record<RepairStatus, string> = {
  reported: "Reported",
  under_review: "Under review",
  awaiting_approval: "Awaiting approval",
  approved: "Approved",
  in_progress: "In progress",
  completed: "Completed",
  cancelled: "Cancelled",
};

/** What a driver sees on their phone for each status. */
export const DRIVER_STATUS_COPY: Record<RepairStatus, string> = {
  reported: "Sent to your fleet manager",
  under_review: "Your manager is looking at it",
  awaiting_approval: "Waiting for approval",
  approved: "Approved, repair scheduled",
  in_progress: "Being repaired",
  completed: "Fixed",
  cancelled: "Closed without repair",
};

export const REPAIR_STATUS_TONE: Record<RepairStatus, string> = {
  reported: "bg-warning/20 text-[oklch(0.45_0.12_70)] dark:text-warning",
  under_review: "bg-primary/12 text-primary",
  awaiting_approval: "bg-warning/20 text-[oklch(0.45_0.12_70)] dark:text-warning",
  approved: "bg-primary/12 text-primary",
  in_progress: "bg-primary/12 text-primary",
  completed: "bg-success/15 text-[oklch(0.42_0.12_155)] dark:text-success",
  cancelled: "bg-muted text-muted-foreground",
};

export const PRIORITY_LABELS: Record<RepairPriority, string> = {
  low: "Low",
  normal: "Normal",
  high: "High",
  critical: "Critical",
};

/** Plain-language choices for drivers. */
export const DRIVER_PRIORITY_OPTIONS: { value: RepairPriority; label: string; hint: string }[] = [
  { value: "low", label: "Can wait", hint: "Cosmetic or minor" },
  { value: "normal", label: "Needs fixing soon", hint: "Still safe to drive" },
  { value: "high", label: "Urgent", hint: "Getting worse or affects the route" },
  { value: "critical", label: "Unsafe to drive", hint: "Truck should not move" },
];

export const PRIORITY_TONE: Record<RepairPriority, string> = {
  low: "text-muted-foreground",
  normal: "text-foreground",
  high: "text-[oklch(0.45_0.12_70)] dark:text-warning font-semibold",
  critical: "text-[oklch(0.45_0.18_27)] dark:text-[oklch(0.8_0.12_22)] font-bold",
};

/**
 * Next steps a manager can take from each status. Mirrors app.repair_transition_allowed() in SQL,
 * which is what actually enforces the rules. "approved" is reached only by recording an approval.
 */
export const NEXT_STEPS: Record<RepairStatus, { to: RepairStatus; label: string }[]> = {
  reported: [{ to: "under_review", label: "Start review" }],
  under_review: [{ to: "awaiting_approval", label: "Request approval" }],
  awaiting_approval: [],
  approved: [{ to: "in_progress", label: "Start repair" }],
  in_progress: [{ to: "completed", label: "Mark completed" }],
  completed: [],
  cancelled: [],
};

const ALLOWED: [RepairStatus, RepairStatus][] = [
  ["reported", "under_review"],
  ["under_review", "awaiting_approval"],
  ["awaiting_approval", "approved"],
  ["awaiting_approval", "under_review"],
  ["approved", "in_progress"],
  ["in_progress", "completed"],
];

export function canTransition(from: RepairStatus, to: RepairStatus): boolean {
  if (to === "cancelled") return from !== "completed" && from !== "cancelled";
  return ALLOWED.some(([f, t]) => f === from && t === to);
}

export const repairNumber = (n: number) => `R-${n}`;
