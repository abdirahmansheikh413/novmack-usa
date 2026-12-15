"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireMembership } from "@/lib/auth/guards";
import { can } from "@/lib/auth/permissions";
import { reportRepairSchema } from "@/lib/validation/repairs";
import { formToObject, invalid, type FormState } from "@/lib/forms";
import { allow } from "@/lib/services/rate-limit";

export type ReportState = FormState & { repairId?: string };

/** Drivers report for their assigned vehicles; owners/managers for any. report_repair() enforces both. */
export async function reportRepair(_prev: ReportState, fd: FormData): Promise<ReportState> {
  const { user, membership } = await requireMembership();
  if (!can(membership.role, "repairs.report")) return { ok: false, message: "Your role can't report repairs." };
  const values = formToObject(fd);
  const parsed = reportRepairSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  if (!(await allow(`report:${user.id}`, 20, 3600))) return { ok: false, message: "Too many reports in the last hour. Call your manager if it's urgent.", values };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("report_repair", {
    p_vehicle: parsed.data.vehicleId,
    p_title: parsed.data.title,
    p_description: parsed.data.description,
    p_priority: parsed.data.priority,
  });
  if (error || !data) {
    console.error("report_repair failed", error?.code, error?.message);
    return { ok: false, message: "We couldn't send this report. Check your connection and try again.", values };
  }
  revalidatePath("/driver");
  revalidatePath("/repairs");
  return { ok: true, repairId: data };
}

export async function withdrawRepair(repairId: string): Promise<{ error?: string }> {
  await requireMembership();
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_my_repair", { p_repair: z.uuid().parse(repairId) });
  revalidatePath("/driver");
  revalidatePath(`/driver/repairs/${repairId}`);
  return error ? { error: error.message } : {};
}
