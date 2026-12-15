"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireCapability } from "@/lib/auth/guards";
import { recordSchema, scheduleSchema } from "@/lib/validation/repairs";
import { formToObject, invalid, type FormState } from "@/lib/forms";
import type { MaintenanceCategory } from "@/lib/maintenance";

const uuid = z.uuid();

function refresh(vehicleId: string) {
  revalidatePath("/maintenance");
  revalidatePath(`/fleet/${vehicleId}`);
  revalidatePath("/overview");
  revalidatePath("/driver");
}

export async function createSchedule(vehicleId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const { user, membership } = await requireCapability("maintenance.write");
  const values = formToObject(fd);
  const parsed = scheduleSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  const d = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.from("maintenance_schedules").insert({
    organization_id: membership.organizationId,
    vehicle_id: uuid.parse(vehicleId),
    category: d.category as MaintenanceCategory,
    custom_label: d.category === "custom" ? (d.customLabel ?? null) : null,
    interval_miles: d.intervalMiles ?? null,
    interval_days: d.intervalDays ?? null,
    last_done_miles: d.intervalMiles ? (d.lastDoneMiles ?? null) : null,
    last_done_on: d.intervalDays ? (d.lastDoneOn ?? null) : null,
    notes: d.notes ?? null,
    created_by: user.id,
  });
  if (error) {
    console.error("schedule insert failed", error.code, error.message);
    return { ok: false, message: "We couldn't save this schedule.", values };
  }
  refresh(vehicleId);
  return { ok: true, message: "Schedule added." };
}

export async function recordMaintenance(vehicleId: string, scheduleId: string | null, _prev: FormState, fd: FormData): Promise<FormState> {
  const { user, membership } = await requireCapability("maintenance.write");
  const values = formToObject(fd);
  const parsed = recordSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  const supabase = await createClient();

  let category: MaintenanceCategory = "custom";
  let customLabel: string | null = null;
  if (scheduleId) {
    const { data: s } = await supabase.from("maintenance_schedules").select("category, custom_label, vehicle_id").eq("id", uuid.parse(scheduleId)).maybeSingle();
    if (!s || s.vehicle_id !== vehicleId) return { ok: false, message: "Schedule not found.", values };
    category = s.category;
    customLabel = s.custom_label;
  } else {
    const c = z.enum(["oil_change", "tires", "inspection", "engine_service", "custom"]).safeParse(values.category);
    if (!c.success) return { ok: false, fieldErrors: { category: ["Choose a type"] }, values };
    category = c.data;
    customLabel = category === "custom" ? (values.customLabel?.trim() || null) : null;
    if (category === "custom" && (!customLabel || customLabel.length < 2)) return { ok: false, fieldErrors: { customLabel: ["Name what was done"] }, values };
  }

  const { error } = await supabase.from("maintenance_records").insert({
    organization_id: membership.organizationId,
    vehicle_id: uuid.parse(vehicleId),
    schedule_id: scheduleId,
    category,
    custom_label: customLabel,
    performed_on: parsed.data.performedOn,
    odometer_miles: parsed.data.odometerMiles ?? null,
    vendor_id: parsed.data.vendorId,
    cost_cents: parsed.data.cost ?? null,
    notes: parsed.data.notes ?? null,
    recorded_by: user.id,
  });
  if (error) {
    console.error("maintenance record failed", error.code, error.message);
    return { ok: false, message: error.code === "23514" ? "Check the date: it can't be in the future." : "We couldn't record this service.", values };
  }
  refresh(vehicleId);
  return { ok: true, message: "Service recorded." };
}

export async function archiveSchedule(vehicleId: string, scheduleId: string) {
  const { membership } = await requireCapability("maintenance.write");
  const supabase = await createClient();
  await supabase
    .from("maintenance_schedules")
    .update({ archived_at: new Date().toISOString() })
    .eq("id", uuid.parse(scheduleId))
    .eq("organization_id", membership.organizationId);
  refresh(vehicleId);
}
