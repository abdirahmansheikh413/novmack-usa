"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth/guards";
import { organizationSchema } from "@/lib/validation/onboarding";
import { formToObject, invalid, type FormState } from "@/lib/forms";

export async function createOrganization(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireUser();
  const values = formToObject(fd);
  const parsed = organizationSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  const d = parsed.data;

  const supabase = await createClient();
  // Runs as the user. The database function checks verification, creates the org and owner membership atomically.
  const { error } = await supabase.rpc("create_organization", {
    p_name: d.companyName,
    p_contact_name: d.contactName,
    p_contact_email: d.contactEmail,
    p_contact_phone: d.contactPhone ?? "",
    p_fleet_size: d.fleetSize,
    p_address_line1: d.addressLine1,
    p_address_line2: d.addressLine2 ?? "",
    p_city: d.city,
    p_state: d.state,
    p_postal_code: d.postalCode,
    p_country: d.country,
    p_language: d.language,
  });
  if (error) {
    if (error.message.includes("already belong")) redirect("/overview");
    console.error("create_organization failed", error.code, error.message);
    return { ok: false, message: "We couldn't create your organization. Check the details and try again.", values };
  }
  redirect("/overview");
}
