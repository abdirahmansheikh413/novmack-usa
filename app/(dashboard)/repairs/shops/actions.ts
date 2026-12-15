"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireCapability } from "@/lib/auth/guards";
import { vendorSchema } from "@/lib/validation/repairs";
import { formToObject, invalid, type FormState } from "@/lib/forms";

const row = (d: z.infer<typeof vendorSchema>) => ({ name: d.name, phone: d.phone ?? null, email: d.email ?? null, address: d.address ?? null, notes: d.notes ?? null });
const dup = (values: Record<string, string>): FormState => ({ ok: false, fieldErrors: { name: ["You already have a shop with this name."] }, values });

export async function createVendor(_prev: FormState, fd: FormData): Promise<FormState> {
  const { membership } = await requireCapability("repairs.manage");
  const values = formToObject(fd);
  const parsed = vendorSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  const supabase = await createClient();
  const { error } = await supabase.from("vendors").insert({ ...row(parsed.data), organization_id: membership.organizationId });
  if (error) {
    if (error.code === "23505") return dup(values);
    console.error("vendor insert failed", error.code, error.message);
    return { ok: false, message: "We couldn't save this shop.", values };
  }
  revalidatePath("/repairs/shops");
  return { ok: true, message: `${parsed.data.name} added.` };
}

export async function updateVendor(id: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const { membership } = await requireCapability("repairs.manage");
  const values = formToObject(fd);
  const parsed = vendorSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  const supabase = await createClient();
  const { error } = await supabase.from("vendors").update(row(parsed.data)).eq("id", z.uuid().parse(id)).eq("organization_id", membership.organizationId);
  if (error) {
    if (error.code === "23505") return dup(values);
    return { ok: false, message: "We couldn't save this shop.", values };
  }
  revalidatePath("/repairs/shops");
  redirect("/repairs/shops");
}

export async function archiveVendor(id: string) {
  const { membership } = await requireCapability("repairs.manage");
  const supabase = await createClient();
  await supabase.from("vendors").update({ archived_at: new Date().toISOString() }).eq("id", z.uuid().parse(id)).eq("organization_id", membership.organizationId);
  revalidatePath("/repairs/shops");
  redirect("/repairs/shops");
}
