"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireCapability, requireUser } from "@/lib/auth/guards";
import { organizationSchema, profileSchema } from "@/lib/validation/onboarding";
import { formToObject, invalid, type FormState } from "@/lib/forms";

export async function updateProfile(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const values = formToObject(fd);
  const parsed = profileSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ full_name: parsed.data.fullName, phone: parsed.data.phone ?? null, preferred_language: parsed.data.language })
    .eq("id", user.id);
  if (error) return { ok: false, message: "We couldn't save your profile. Please try again.", values };
  revalidatePath("/", "layout");
  return { ok: true, message: "Profile saved.", values };
}

export async function updateOrganization(_prev: FormState, fd: FormData): Promise<FormState> {
  const { membership } = await requireCapability("org.manage");
  const values = formToObject(fd);
  const parsed = organizationSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  const d = parsed.data;
  const supabase = await createClient();
  // RLS also limits this update to owners of this organization.
  const { error } = await supabase
    .from("organizations")
    .update({
      name: d.companyName,
      contact_name: d.contactName,
      contact_email: d.contactEmail,
      contact_phone: d.contactPhone ?? null,
      fleet_size: d.fleetSize,
      address_line1: d.addressLine1,
      address_line2: d.addressLine2 ?? null,
      city: d.city,
      state: d.state,
      postal_code: d.postalCode,
      preferred_language: d.language,
    })
    .eq("id", membership.organizationId);
  if (error) {
    console.error("organization update failed", error.code, error.message);
    return { ok: false, message: "We couldn't save these details. Please try again.", values };
  }
  revalidatePath("/", "layout");
  return { ok: true, message: "Organization details saved." };
}
