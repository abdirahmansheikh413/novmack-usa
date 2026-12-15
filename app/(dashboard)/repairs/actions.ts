"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireCapability } from "@/lib/auth/guards";
import { approvalSchema, commentSchema, repairDetailsSchema } from "@/lib/validation/repairs";
import { formToObject, invalid, type FormState } from "@/lib/forms";
import { canTransition, type RepairStatus } from "@/lib/repairs";

const uuid = z.uuid();
const STEP = z.enum(["under_review", "awaiting_approval", "in_progress", "completed"]);

function refresh(id: string) {
  revalidatePath("/repairs");
  revalidatePath(`/repairs/${id}`);
  revalidatePath("/overview");
  revalidatePath("/fleet", "layout");
  revalidatePath("/driver", "layout");
}

/** Messages raised by the workflow trigger are written for people; anything else is generic. */
const friendly = (m: string) => (/repair|approv|closed/i.test(m) ? m : "That change couldn't be saved. Refresh and try again.");

export async function moveRepair(id: string, to: string): Promise<{ error?: string }> {
  const { membership } = await requireCapability("repairs.manage");
  const target = STEP.parse(to) as RepairStatus;
  const supabase = await createClient();
  const { data: current } = await supabase.from("repair_requests").select("status").eq("id", uuid.parse(id)).maybeSingle();
  if (!current) return { error: "Repair not found." };
  if (!canTransition(current.status, target)) return { error: "That step isn't available from the current status." };
  const { error } = await supabase.from("repair_requests").update({ status: target }).eq("id", id).eq("organization_id", membership.organizationId);
  refresh(id);
  return error ? { error: friendly(error.message) } : {};
}

export async function cancelRepair(id: string, reason: string): Promise<{ error?: string }> {
  const { user, membership } = await requireCapability("repairs.manage");
  const text = z.string().trim().min(3, "Say why it's being cancelled").max(500).safeParse(reason);
  if (!text.success) return { error: text.error.issues[0].message };
  const supabase = await createClient();
  const { error } = await supabase.from("repair_requests").update({ status: "cancelled" }).eq("id", uuid.parse(id)).eq("organization_id", membership.organizationId);
  if (error) return { error: friendly(error.message) };
  await supabase.from("repair_activity").insert({ organization_id: membership.organizationId, repair_request_id: id, actor_id: user.id, event: "comment", data: { text: `Cancelled: ${text.data}` } });
  refresh(id);
  return {};
}

export async function decideRepair(id: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const { user, membership } = await requireCapability("repairs.manage");
  const values = formToObject(fd);
  const parsed = approvalSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  const supabase = await createClient();
  // Inserting the decision moves the repair (database trigger), so the two can't disagree.
  const { error } = await supabase.from("repair_approvals").insert({
    organization_id: membership.organizationId,
    repair_request_id: uuid.parse(id),
    approver_id: user.id,
    decision: parsed.data.decision,
    approved_amount_cents: parsed.data.decision === "approved" ? (parsed.data.amount ?? null) : null,
    note: parsed.data.note ?? null,
  });
  if (error) return { ok: false, message: friendly(error.message), values };
  refresh(id);
  return { ok: true, message: parsed.data.decision === "approved" ? "Repair approved." : "Sent back for review." };
}

export async function updateRepairDetails(id: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const { membership } = await requireCapability("repairs.manage");
  const values = formToObject(fd);
  const parsed = repairDetailsSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  const supabase = await createClient();
  const { error } = await supabase
    .from("repair_requests")
    .update({
      vendor_id: parsed.data.vendorId,
      estimated_cost_cents: parsed.data.estimatedCost ?? null,
      actual_cost_cents: parsed.data.actualCost ?? null,
      priority: parsed.data.priority,
    })
    .eq("id", uuid.parse(id))
    .eq("organization_id", membership.organizationId);
  if (error) return { ok: false, message: friendly(error.message), values };
  refresh(id);
  return { ok: true, message: "Details saved." };
}

export async function addComment(id: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const { user, membership } = await requireCapability("repairs.manage");
  const values = formToObject(fd);
  const parsed = commentSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  const supabase = await createClient();
  const { error } = await supabase.from("repair_activity").insert({
    organization_id: membership.organizationId,
    repair_request_id: uuid.parse(id),
    actor_id: user.id,
    event: "comment",
    data: { text: parsed.data.text },
  });
  if (error) return { ok: false, message: "We couldn't add your comment.", values };
  revalidatePath(`/repairs/${id}`);
  return { ok: true, message: "Comment added." };
}
