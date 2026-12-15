"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireCapability } from "@/lib/auth/guards";
import { mileageSchema, vehicleSchema } from "@/lib/validation/fleet";
import { formToObject, invalid, type FormState } from "@/lib/forms";

const uuid = z.uuid();

function toRow(d: z.infer<typeof vehicleSchema>) {
  return {
    unit_number: d.unitNumber,
    vin: d.vin ?? null,
    make: d.make,
    model: d.model,
    year: d.year,
    engine_type: d.engineType ?? null,
    license_plate: d.licensePlate ?? null,
    license_state: d.licenseState ?? null,
    category: d.category,
    status: d.status,
    notes: d.notes ?? null,
  };
}

function uniqueError(message: string, values: Record<string, string>): FormState {
  if (message.includes("vehicles_vin_idx")) return { ok: false, fieldErrors: { vin: ["Another active vehicle already has this VIN."] }, values };
  return { ok: false, fieldErrors: { unitNumber: ["Another active vehicle already uses this unit number."] }, values };
}

export async function createVehicle(_prev: FormState, fd: FormData): Promise<FormState> {
  const { user, membership } = await requireCapability("vehicles.write");
  const values = formToObject(fd);
  const parsed = vehicleSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("vehicles")
    .insert({ ...toRow(parsed.data), odometer_miles: parsed.data.odometerMiles, organization_id: membership.organizationId, created_by: user.id })
    .select("id")
    .single();
  if (error) {
    if (error.code === "23505") return uniqueError(error.message, values);
    console.error("vehicle insert failed", error.code, error.message);
    return { ok: false, message: "We couldn't save this vehicle. Please try again.", values };
  }
  revalidatePath("/fleet");
  redirect(`/fleet/${data.id}?created=1`);
}

export async function updateVehicle(id: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const { membership } = await requireCapability("vehicles.write");
  const values = formToObject(fd);
  const parsed = vehicleSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);

  const supabase = await createClient();
  // Mileage changes go through mileage_logs (so they're recorded and can't silently go backwards).
  const { data: current } = await supabase.from("vehicles").select("odometer_miles").eq("id", uuid.parse(id)).single();
  const { error } = await supabase.from("vehicles").update(toRow(parsed.data)).eq("id", id).eq("organization_id", membership.organizationId);
  if (error) {
    if (error.code === "23505") return uniqueError(error.message, values);
    console.error("vehicle update failed", error.code, error.message);
    return { ok: false, message: "We couldn't save your changes. Please try again.", values };
  }
  if (current && parsed.data.odometerMiles !== current.odometer_miles) {
    const r = await recordMileage(id, membership.organizationId, parsed.data.odometerMiles, "Edited on vehicle form");
    if (r) return { ok: false, fieldErrors: { odometerMiles: [r] }, values };
  }
  revalidatePath("/fleet");
  revalidatePath(`/fleet/${id}`);
  redirect(`/fleet/${id}`);
}

async function recordMileage(vehicleId: string, organizationId: string, miles: number, note?: string): Promise<string | null> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const { error } = await supabase.from("mileage_logs").insert({
    organization_id: organizationId,
    vehicle_id: vehicleId,
    odometer_miles: miles,
    note: note ?? null,
    recorded_by: auth.user!.id,
  });
  if (!error) return null;
  if (error.code === "P0001") return error.message;
  console.error("mileage insert failed", error.code, error.message);
  return "We couldn't record this reading.";
}

export async function logMileage(vehicleId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  // Drivers log mileage for their own vehicle from the driver portal; RLS limits them to it.
  const { membership } = await requireCapability("vehicles.read");
  const values = formToObject(fd);
  const parsed = mileageSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  const err = await recordMileage(uuid.parse(vehicleId), membership.organizationId, parsed.data.odometerMiles, parsed.data.note);
  if (err) return { ok: false, fieldErrors: { odometerMiles: [err] }, values };
  revalidatePath(`/fleet/${vehicleId}`);
  revalidatePath("/driver");
  return { ok: true, message: "Mileage recorded." };
}

export async function setArchived(vehicleId: string, archived: boolean) {
  const { membership } = await requireCapability("vehicles.write");
  const supabase = await createClient();
  await supabase
    .from("vehicles")
    .update({ status: archived ? "archived" : "active" })
    .eq("id", uuid.parse(vehicleId))
    .eq("organization_id", membership.organizationId);
  revalidatePath("/fleet");
  revalidatePath(`/fleet/${vehicleId}`);
}

export async function assignDriver(vehicleId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  await requireCapability("drivers.manage");
  const raw = String(fd.get("driverId") ?? "");
  const driver = raw === "" ? null : uuid.safeParse(raw).data;
  if (driver === undefined) return { ok: false, message: "Choose a driver." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("assign_vehicle", { p_vehicle: uuid.parse(vehicleId), p_driver: driver as string });
  if (error) {
    console.error("assign_vehicle failed", error.code, error.message);
    return { ok: false, message: error.code === "P0001" ? error.message : "We couldn't change the assignment." };
  }
  revalidatePath(`/fleet/${vehicleId}`);
  revalidatePath("/drivers");
  return { ok: true, message: driver ? "Driver assigned." : "Vehicle unassigned." };
}
