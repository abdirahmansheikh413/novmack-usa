import { describe, expect, it } from "vitest";
import { centsToInput, formatCents, parseDollarsToCents } from "@/lib/money";
import { canTransition, NEXT_STEPS, REPAIR_STATUSES } from "@/lib/repairs";
import { daysBetween, describeDue, dueState } from "@/lib/maintenance";
import { approvalSchema, recordSchema, reportRepairSchema, scheduleSchema } from "@/lib/validation/repairs";

describe("money", () => {
  it("parses what people type into integer cents without floating-point error", () => {
    expect(parseDollarsToCents("1250")).toBe(125_000);
    expect(parseDollarsToCents("$1,250.5")).toBe(125_050);
    expect(parseDollarsToCents("0.29")).toBe(29); // 0.29 * 100 would be 28.999… as a float
    expect(parseDollarsToCents("19.99")).toBe(1999);
    expect(parseDollarsToCents("  ")).toBeNull();
  });

  it("rejects malformed or out-of-range amounts", () => {
    for (const bad of ["-5", "1.234", "abc", "12e3", "10000000", "1..2"]) expect(parseDollarsToCents(bad)).toBeNaN();
  });

  it("formats and round-trips", () => {
    expect(formatCents(123_456_78)).toBe("$123,456.78");
    expect(formatCents(5)).toBe("$0.05");
    expect(formatCents(null)).toBe("—");
    expect(parseDollarsToCents(centsToInput(98_765))).toBe(98_765);
    expect(centsToInput(null)).toBe("");
  });
});

describe("repair workflow", () => {
  it("allows the happy path and sending back for review", () => {
    expect(canTransition("reported", "under_review")).toBe(true);
    expect(canTransition("under_review", "awaiting_approval")).toBe(true);
    expect(canTransition("awaiting_approval", "under_review")).toBe(true);
    expect(canTransition("approved", "in_progress")).toBe(true);
    expect(canTransition("in_progress", "completed")).toBe(true);
  });

  it("refuses skipping steps and reopening closed repairs", () => {
    expect(canTransition("reported", "completed")).toBe(false);
    expect(canTransition("under_review", "approved")).toBe(false);
    expect(canTransition("completed", "in_progress")).toBe(false);
    expect(canTransition("cancelled", "reported")).toBe(false);
  });

  it("can cancel any open repair", () => {
    for (const s of ["reported", "under_review", "awaiting_approval", "approved", "in_progress"] as const) expect(canTransition(s, "cancelled")).toBe(true);
    expect(canTransition("completed", "cancelled")).toBe(false);
  });

  it("every offered next step is an allowed transition", () => {
    for (const s of REPAIR_STATUSES) for (const step of NEXT_STEPS[s]) expect(canTransition(s, step.to)).toBe(true);
  });
});

describe("maintenance due dates", () => {
  const today = "2026-12-15";
  it("counts calendar days across months and years", () => {
    expect(daysBetween(today, "2026-12-29")).toBe(14);
    expect(daysBetween(today, "2027-01-01")).toBe(17);
    expect(daysBetween(today, "2026-12-14")).toBe(-1);
  });

  it("is due by whichever limit comes first", () => {
    expect(dueState({ next_due_miles: 210_000, next_due_on: "2027-06-01" }, 205_000, today).state).toBe("ok");
    expect(dueState({ next_due_miles: 210_000, next_due_on: "2027-06-01" }, 209_200, today).state).toBe("due_soon");
    expect(dueState({ next_due_miles: 210_000, next_due_on: "2026-12-20" }, 100, today).state).toBe("due_soon");
    expect(dueState({ next_due_miles: 210_000, next_due_on: "2026-12-14" }, 100, today).state).toBe("overdue");
    expect(dueState({ next_due_miles: 210_000, next_due_on: null }, 210_000, today).state).toBe("overdue");
    expect(dueState({ next_due_miles: null, next_due_on: today }, 0, today).state).toBe("due_soon");
  });

  it("describes what's left in plain words", () => {
    expect(describeDue(dueState({ next_due_miles: 210_000, next_due_on: "2026-12-25" }, 209_000, today))).toBe("in 1,000 mi or in 10 days");
    expect(describeDue(dueState({ next_due_miles: 210_000, next_due_on: null }, 211_500, today))).toBe("1,500 mi over");
    expect(describeDue(dueState({ next_due_miles: null, next_due_on: "2026-12-10" }, 0, today))).toBe("5 days late");
  });
});

describe("repair and maintenance validation", () => {
  it("requires a vehicle, a short title, details and an urgency to report", () => {
    const r = reportRepairSchema.safeParse({ vehicleId: "nope", title: "a", description: "", priority: "whenever" });
    expect(r.success).toBe(false);
    expect(Object.keys(r.error!.flatten().fieldErrors).sort()).toEqual(["description", "priority", "title", "vehicleId"]);
  });

  it("needs a note to send a repair back, and parses the approved amount", () => {
    expect(approvalSchema.safeParse({ decision: "rejected", amount: "", note: "" }).success).toBe(false);
    const ok = approvalSchema.parse({ decision: "approved", amount: "1,200.00", note: "" });
    expect(ok.amount).toBe(120_000);
  });

  it("schedules need an interval and a starting point for it", () => {
    expect(scheduleSchema.safeParse({ category: "oil_change" }).success).toBe(false);
    expect(scheduleSchema.safeParse({ category: "oil_change", intervalMiles: "15,000" }).success).toBe(false);
    const ok = scheduleSchema.parse({ category: "oil_change", intervalMiles: "15,000", lastDoneMiles: "200000" });
    expect(ok.intervalMiles).toBe(15_000);
    expect(scheduleSchema.safeParse({ category: "custom", intervalDays: "30", lastDoneOn: "2026-12-01" }).success).toBe(false);
  });

  it("service records need a date and accept an optional cost", () => {
    expect(recordSchema.safeParse({ performedOn: "" }).success).toBe(false);
    const ok = recordSchema.parse({ performedOn: "2026-12-10", odometerMiles: "209,500", cost: "325", vendorId: "" });
    expect(ok).toMatchObject({ odometerMiles: 209_500, cost: 32_500, vendorId: null });
  });
});
