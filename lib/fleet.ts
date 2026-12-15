import type { Database } from "@/types/database";

export type VehicleCategory = Database["public"]["Enums"]["vehicle_category"];
export type VehicleStatus = Database["public"]["Enums"]["vehicle_status"];
export type DocumentKind = Database["public"]["Enums"]["document_kind"];

export const CATEGORY_LABELS: Record<VehicleCategory, string> = {
  semi_truck: "Semi-truck",
  trailer: "Trailer",
  box_truck: "Box truck",
  commercial_van: "Commercial van",
  other: "Other commercial vehicle",
};

export const STATUS_LABELS: Record<VehicleStatus, string> = {
  active: "Active",
  under_repair: "Under repair",
  maintenance_due: "Maintenance due",
  out_of_service: "Out of service",
  archived: "Archived",
};

/** Tailwind classes for status pills (text meets AA contrast in both themes). */
export const STATUS_TONE: Record<VehicleStatus, string> = {
  active: "bg-success/15 text-[oklch(0.42_0.12_155)] dark:text-success",
  under_repair: "bg-primary/12 text-primary",
  maintenance_due: "bg-warning/20 text-[oklch(0.45_0.12_70)] dark:text-warning",
  out_of_service: "bg-destructive/12 text-[oklch(0.45_0.18_27)] dark:text-[oklch(0.8_0.12_22)]",
  archived: "bg-muted text-muted-foreground",
};

export const DOCUMENT_KIND_LABELS: Record<DocumentKind, string> = {
  vehicle_photo: "Photo",
  registration: "Registration",
  insurance: "Insurance",
  repair_photo: "Repair photo",
  invoice_original: "Invoice",
  receipt: "Receipt",
  other: "Other",
};

/** Kinds a manager can attach to a vehicle in Milestone 2. */
export const VEHICLE_DOCUMENT_KINDS = ["vehicle_photo", "registration", "insurance", "other"] as const satisfies readonly DocumentKind[];

export const ALLOWED_UPLOAD_TYPES = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
} as const;
export type UploadMime = keyof typeof ALLOWED_UPLOAD_TYPES;
export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

export const US_STATES = "AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY".split(" ");

export const miles = (n: number) => `${n.toLocaleString("en-US")} mi`;
