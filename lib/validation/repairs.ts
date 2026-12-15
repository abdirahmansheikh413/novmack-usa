import { z } from "zod";
import { email, optionalText, phone } from "./common";
import { parseDollarsToCents } from "@/lib/money";
import { MAINTENANCE_CATEGORIES } from "@/lib/maintenance";

/** Optional dollar amount typed by a person → integer cents (or undefined). */
export const dollars = z
  .string()
  .optional()
  .transform((v, ctx) => {
    const c = parseDollarsToCents(v ?? "");
    if (c === null) return undefined;
    if (Number.isNaN(c)) {
      ctx.addIssue({ code: "custom", message: "Enter an amount like 1250 or 1,250.00" });
      return z.NEVER;
    }
    return c;
  });

export const reportRepairSchema = z.object({
  vehicleId: z.uuid({ error: "Choose a vehicle" }),
  title: z.string().trim().min(3, "Describe the problem in a few words").max(120),
  description: z.string().trim().min(3, "Add a few details").max(4000),
  priority: z.enum(["low", "normal", "high", "critical"], { error: "Choose how urgent it is" }),
});

export const repairDetailsSchema = z.object({
  vendorId: z.union([z.uuid(), z.literal("")]).transform((v) => (v === "" ? null : v)),
  estimatedCost: dollars,
  actualCost: dollars,
  priority: z.enum(["low", "normal", "high", "critical"]),
});

export const approvalSchema = z
  .object({
    decision: z.enum(["approved", "rejected"]),
    amount: dollars,
    note: optionalText(1000),
  })
  .refine((v) => v.decision === "approved" || Boolean(v.note), { path: ["note"], message: "Say why it's being sent back" });

export const commentSchema = z.object({ text: z.string().trim().min(1, "Write a comment").max(2000) });

export const vendorSchema = z.object({
  name: z.string().trim().min(2, "Enter the shop's name").max(120),
  phone,
  email: email.optional().or(z.literal("").transform(() => undefined)),
  address: optionalText(300),
  notes: optionalText(2000),
});

const whole = (min: number, max: number, msg: string) =>
  z
    .string()
    .trim()
    .optional()
    .transform((v, ctx) => {
      if (!v) return undefined;
      const n = Number(v.replace(/,/g, ""));
      if (!Number.isInteger(n) || n < min || n > max) {
        ctx.addIssue({ code: "custom", message: msg });
        return z.NEVER;
      }
      return n;
    });

const isoDate = z
  .string()
  .trim()
  .optional()
  .refine((v) => !v || /^\d{4}-\d{2}-\d{2}$/.test(v), "Use a valid date")
  .transform((v) => v || undefined);

export const scheduleSchema = z
  .object({
    category: z.enum(MAINTENANCE_CATEGORIES as [string, ...string[]], { error: "Choose a type" }),
    customLabel: optionalText(80),
    intervalMiles: whole(100, 1_000_000, "Enter miles between 100 and 1,000,000"),
    intervalDays: whole(1, 3650, "Enter days between 1 and 3,650"),
    lastDoneMiles: whole(0, 5_000_000, "Enter whole miles"),
    lastDoneOn: isoDate,
    notes: optionalText(1000),
  })
  .superRefine((v, ctx) => {
    if (!v.intervalMiles && !v.intervalDays) ctx.addIssue({ code: "custom", path: ["intervalMiles"], message: "Set a mileage interval, a time interval, or both" });
    if (v.intervalMiles && v.lastDoneMiles === undefined) ctx.addIssue({ code: "custom", path: ["lastDoneMiles"], message: "Enter the odometer when it was last done" });
    if (v.intervalDays && !v.lastDoneOn) ctx.addIssue({ code: "custom", path: ["lastDoneOn"], message: "Enter when it was last done" });
    if (v.category === "custom" && (!v.customLabel || v.customLabel.length < 2)) ctx.addIssue({ code: "custom", path: ["customLabel"], message: "Name this maintenance item" });
  });

export const recordSchema = z.object({
  performedOn: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter the date it was done"),
  odometerMiles: whole(0, 5_000_000, "Enter whole miles"),
  vendorId: z.union([z.uuid(), z.literal("")]).optional().transform((v) => (v ? v : null)),
  cost: dollars,
  notes: optionalText(2000),
});
