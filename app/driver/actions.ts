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

/**
 * For reports sent from the phone's outbox: if a send dropped after the server saved the report,
 * the retry finds it here instead of filing it twice. Only the caller's own reports are searched.
 */
export async function findMyReport(input: { vehicleId: string; title: string; since: string }): Promise<string | null> {
  await requireMembership();
  const parsed = z.object({ vehicleId: z.uuid(), title: z.string().trim().min(1).max(120), since: z.iso.datetime() }).safeParse(input);
  if (!parsed.success) return null;
  const supabase = await createClient();
  const { data } = await supabase.rpc("my_repair_requests");
  // Allow a little clock difference between the phone and the server.
  const since = new Date(parsed.data.since).getTime() - 5 * 60_000;
  const hit = (data ?? []).find((r) => r.vehicle_id === parsed.data.vehicleId && r.title.trim() === parsed.data.title && new Date(r.created_at).getTime() >= since);
  return hit?.id ?? null;
}

export async function withdrawRepair(repairId: string): Promise<{ error?: string }> {
  await requireMembership();
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_my_repair", { p_repair: z.uuid().parse(repairId) });
  revalidatePath("/driver");
  revalidatePath(`/driver/repairs/${repairId}`);
  return error ? { error: error.message } : {};
}
