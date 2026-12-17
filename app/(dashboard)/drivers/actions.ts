"use server";

import { DEMO_OFF, isDemoOrg } from "@/lib/demo";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireCapability } from "@/lib/auth/guards";
import { driverSchema } from "@/lib/validation/fleet";
import { formToObject, invalid, type FormState } from "@/lib/forms";
import { createInvitation, INVITE_ERRORS } from "@/lib/services/invitations";
import { allow } from "@/lib/services/rate-limit";

const uuid = z.uuid();

function toRow(d: z.infer<typeof driverSchema>) {
  return {
    full_name: d.fullName,
    email: d.email ?? null,
    phone: d.phone ?? null,
    license_number: d.licenseNumber ?? null,
    license_state: d.licenseState ?? null,
    license_expires_on: d.licenseExpiresOn ?? null,
    notes: d.notes ?? null,
  };
}

const duplicate = (values: Record<string, string>): FormState => ({ ok: false, fieldErrors: { email: ["Another driver already uses this email."] }, values });

export async function createDriver(_prev: FormState, fd: FormData): Promise<FormState> {
  const { membership } = await requireCapability("drivers.manage");
  const values = formToObject(fd);
  const parsed = driverSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("drivers")
    .insert({ ...toRow(parsed.data), organization_id: membership.organizationId })
    .select("id")
    .single();
  if (error) {
    if (error.code === "23505") return duplicate(values);
    console.error("driver insert failed", error.code, error.message);
    return { ok: false, message: "We couldn't save this driver. Please try again.", values };
  }
  revalidatePath("/drivers");
  redirect(`/drivers/${data.id}`);
}

export async function updateDriver(id: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const { membership } = await requireCapability("drivers.manage");
  const values = formToObject(fd);
  const parsed = driverSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  const supabase = await createClient();
  const { error } = await supabase.from("drivers").update(toRow(parsed.data)).eq("id", uuid.parse(id)).eq("organization_id", membership.organizationId);
  if (error) {
    if (error.code === "23505") return duplicate(values);
    console.error("driver update failed", error.code, error.message);
    return { ok: false, message: "We couldn't save your changes. Please try again.", values };
  }
  revalidatePath("/drivers");
  revalidatePath(`/drivers/${id}`);
  return { ok: true, message: "Driver saved." };
}

export async function setDriverArchived(id: string, archived: boolean) {
  const { membership } = await requireCapability("drivers.manage");
  const supabase = await createClient();
  await supabase
    .from("drivers")
    .update({ archived_at: archived ? new Date().toISOString() : null, status: archived ? "inactive" : "active" })
    .eq("id", uuid.parse(id))
    .eq("organization_id", membership.organizationId);
  revalidatePath("/drivers");
  revalidatePath(`/drivers/${id}`);
}

export type DriverInviteState = { ok: boolean; message?: string; link?: string };

/** Invites this driver to the app using the email on their record. */
export async function inviteDriver(id: string, _prev: DriverInviteState): Promise<DriverInviteState> {
  const { user, membership } = await requireCapability("drivers.manage");
  if (isDemoOrg(membership.organizationId)) return { ok: false, message: DEMO_OFF.invite };
  if (!(await allow(`invite:${user.id}`, 30, 3600))) return { ok: false, message: "Too many invitations in the last hour. Try again later." };
  const supabase = await createClient();
  const { data: driver } = await supabase.from("drivers").select("email, user_id").eq("id", uuid.parse(id)).maybeSingle();
  if (!driver) return { ok: false, message: "Driver not found." };
  if (driver.user_id) return { ok: false, message: "This driver already has an account." };
  if (!driver.email) return { ok: false, message: "Add an email address for this driver first." };
  const result = await createInvitation(membership.organizationId, user.id, driver.email, "driver");
  if (!result.ok) return { ok: false, message: INVITE_ERRORS[result.reason] };
  return { ok: true, message: "Invitation created.", link: result.link };
}
