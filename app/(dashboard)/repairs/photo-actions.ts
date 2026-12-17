"use server";

import { DEMO_OFF, isDemoOrg } from "@/lib/demo";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireMembership } from "@/lib/auth/guards";
import { can } from "@/lib/auth/permissions";
import { allow } from "@/lib/services/rate-limit";
import { createUploadUrl, inspectUpload, removeObject, repairPath } from "@/lib/services/documents";

const IMAGE = z.enum(["image/jpeg", "image/png", "image/webp"], { error: "Photos must be JPEG, PNG or WebP" });
const input = z.object({
  repairId: z.uuid(),
  fileName: z.string().trim().min(1).max(200),
  mimeType: IMAGE,
  size: z.number().int().min(1, "That photo is empty").max(15 * 1024 * 1024, "Photos must be 15 MB or smaller"),
});
type Input = z.input<typeof input>;

/** Finds the repair if the caller may add photos to it: office roles for any repair, others for their own reports. */
async function findRepair(repairId: string) {
  const { user, membership } = await requireMembership();
  const supabase = await createClient();
  if (can(membership.role, "repairs.manage")) {
    const { data } = await supabase.from("repair_requests").select("id, vehicle_id, status").eq("id", repairId).maybeSingle();
    return data ? { ...data, user, membership } : null;
  }
  const { data } = await supabase.rpc("my_repair_requests");
  const mine = data?.find((r) => r.id === repairId);
  return mine ? { id: mine.id, vehicle_id: mine.vehicle_id, status: mine.status, user, membership } : null;
}

export type PhotoTicket = { ok: true; path: string; token: string } | { ok: false; error: string };

export async function requestRepairPhoto(raw: Input): Promise<PhotoTicket> {
  const parsed = input.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "That photo can't be uploaded." };
  const repair = await findRepair(parsed.data.repairId);
  if (!repair) return { ok: false, error: "Repair not found." };
  if (repair.status === "completed" || repair.status === "cancelled") return { ok: false, error: "This repair is closed." };
  if (isDemoOrg(repair.membership.organizationId)) return { ok: false, error: DEMO_OFF.upload };
  if (!(await allow(`upload:${repair.user.id}`, 60, 3600))) return { ok: false, error: "Too many uploads in the last hour. Try again later." };
  const path = repairPath(repair.membership.organizationId, repair.id, parsed.data.mimeType);
  return { ok: true, path, token: await createUploadUrl(path) };
}

export async function confirmRepairPhoto(raw: Input & { path: string }): Promise<{ ok: boolean; error?: string }> {
  const parsed = input.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "That upload isn't valid." };
  const repair = await findRepair(parsed.data.repairId);
  const prefix = repair ? `${repair.membership.organizationId}/repairs/${repair.id}/` : null;
  if (!repair || !prefix || !raw.path.startsWith(prefix) || !/^[0-9a-f-]{36}\/repairs\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp)$/.test(raw.path)) {
    return { ok: false, error: "That upload isn't valid." };
  }
  const checked = await inspectUpload(raw.path, parsed.data.mimeType);
  if (!checked.ok) return { ok: false, error: checked.reason };

  const supabase = await createClient();
  const { error } = await supabase.from("documents").insert({
    organization_id: repair.membership.organizationId,
    vehicle_id: repair.vehicle_id,
    repair_request_id: repair.id,
    kind: "repair_photo",
    path: raw.path,
    file_name: parsed.data.fileName,
    mime_type: checked.mime,
    size_bytes: checked.size,
    sha256: checked.sha256,
    uploaded_by: repair.user.id,
  });
  if (error) {
    await removeObject(raw.path);
    console.error("repair photo insert failed", error.code, error.message);
    return { ok: false, error: "We couldn't save this photo. Please try again." };
  }

  revalidatePath(`/repairs/${repair.id}`);
  revalidatePath(`/driver/repairs/${repair.id}`);
  return { ok: true };
}
