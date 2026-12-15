import { z } from "zod";
import { email, optionalText, phone } from "./common";
import { ALLOWED_UPLOAD_TYPES, MAX_UPLOAD_BYTES, US_STATES, VEHICLE_DOCUMENT_KINDS } from "@/lib/fleet";

const upperOptional = (re: RegExp, msg: string) =>
  z
    .string()
    .trim()
    .transform((v) => v.toUpperCase())
    .refine((v) => v === "" || re.test(v), msg)
    .transform((v) => (v === "" ? undefined : v));

const stateCode = z
  .string()
  .trim()
  .transform((v) => v.toUpperCase())
  .refine((v) => v === "" || US_STATES.includes(v), "Use a two-letter state code")
  .transform((v) => (v === "" ? undefined : v));

export const CATEGORIES = ["semi_truck", "trailer", "box_truck", "commercial_van", "other"] as const;
export const STATUSES = ["active", "under_repair", "maintenance_due", "out_of_service"] as const;

export const vehicleSchema = z.object({
  unitNumber: z.string().trim().min(1, "Enter a unit number").max(30),
  vin: upperOptional(/^[A-HJ-NPR-Z0-9]{17}$/, "VINs are 17 letters and numbers (no I, O or Q)"),
  make: z.string().trim().min(1, "Enter the make").max(60),
  model: z.string().trim().min(1, "Enter the model").max(60),
  year: z.coerce
    .number({ error: "Enter a year" })
    .int()
    .min(1960, "Enter a year after 1960")
    .max(new Date().getFullYear() + 2, "That year is in the future"),
  engineType: optionalText(80),
  licensePlate: upperOptional(/^[A-Z0-9 \-]{1,12}$/, "Letters, numbers, spaces and dashes only"),
  licenseState: stateCode,
  odometerMiles: z.coerce.number({ error: "Enter the mileage" }).int("Whole miles only").min(0).max(5_000_000),
  category: z.enum(CATEGORIES, { error: "Choose a category" }),
  status: z.enum(STATUSES, { error: "Choose a status" }),
  notes: optionalText(4000),
});

export const driverSchema = z.object({
  fullName: z.string().trim().min(2, "Enter the driver's name").max(120),
  email: email.optional().or(z.literal("").transform(() => undefined)),
  phone,
  licenseNumber: optionalText(30),
  licenseState: stateCode,
  licenseExpiresOn: z
    .string()
    .trim()
    .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "Use a valid date")
    .transform((v) => (v === "" ? undefined : v)),
  notes: optionalText(2000),
});

export const mileageSchema = z.object({
  odometerMiles: z.coerce.number({ error: "Enter the odometer reading" }).int("Whole miles only").min(0).max(5_000_000),
  note: optionalText(500),
});

export const inviteSchema = z.object({
  email,
  role: z.enum(["manager", "driver", "accountant"], { error: "Choose a role" }),
});

export const uploadRequestSchema = z.object({
  vehicleId: z.uuid(),
  kind: z.enum(VEHICLE_DOCUMENT_KINDS),
  fileName: z.string().trim().min(1).max(200),
  mimeType: z.enum(Object.keys(ALLOWED_UPLOAD_TYPES) as [keyof typeof ALLOWED_UPLOAD_TYPES], { error: "Upload a PDF, JPEG, PNG or WebP file" }),
  size: z.number().int().min(1, "That file is empty").max(MAX_UPLOAD_BYTES, "Files must be 15 MB or smaller"),
  driverVisible: z.boolean().default(false),
});
