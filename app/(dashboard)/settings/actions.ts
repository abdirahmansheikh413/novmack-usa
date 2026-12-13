"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth/guards";
import { profileSchema } from "@/lib/validation/onboarding";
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
