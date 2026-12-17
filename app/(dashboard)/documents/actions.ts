"use server";

import { DEMO_OFF, isDemoOrg } from "@/lib/demo";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireCapability } from "@/lib/auth/guards";
import { uploadRequestSchema } from "@/lib/validation/fleet";
import { allow } from "@/lib/services/rate-limit";
import { createUploadUrl, inspectUpload, removeObject, vehiclePath } from "@/lib/services/documents";

type Request = z.input<typeof uploadRequestSchema>;
export type UploadTicket = { ok: true; path: string; token: string } | { ok: false; error: string };

/** Step 1: check permission and the file's declared type/size, then issue a one-time upload URL. */
export async function requestUpload(input: Request): Promise<UploadTicket> {
  const { user, membership } = await requireCapability("vehicles.write");
  const parsed = uploadRequestSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "That file can't be uploaded." };
  if (isDemoOrg(membership.organizationId)) return { ok: false, error: DEMO_OFF.upload };
  if (!(await allow(`upload:${user.id}`, 60, 3600))) return { ok: false, error: "Too many uploads in the last hour. Try again later." };

  const supabase = await createClient();
  const { data: vehicle } = await supabase
    .from("vehicles")
    .select("id")
    .eq("id", parsed.data.vehicleId)
    .eq("organization_id", membership.organizationId)
    .maybeSingle();
  if (!vehicle) return { ok: false, error: "Vehicle not found." };

  const path = vehiclePath(membership.organizationId, vehicle.id, parsed.data.mimeType);
  return { ok: true, path, token: await createUploadUrl(path) };
}

/** Step 2 (after the browser uploads): verify the stored bytes, then record the document. */
export async function confirmUpload(input: Request & { path: string }): Promise<{ ok: boolean; error?: string }> {
  const { user, membership } = await requireCapability("vehicles.write");
  const parsed = uploadRequestSchema.safeParse(input);
  const expectedPrefix = parsed.success ? `${membership.organizationId}/vehicles/${parsed.data.vehicleId}/` : null;
  if (!parsed.success || !expectedPrefix || !/^[0-9a-f-]{36}\/vehicles\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.(pdf|jpg|png|webp)$/.test(input.path) || !input.path.startsWith(expectedPrefix)) {
    return { ok: false, error: "That upload isn't valid." };
  }
  const checked = await inspectUpload(input.path, parsed.data.mimeType);
  if (!checked.ok) return { ok: false, error: checked.reason };

  const supabase = await createClient();
  const { error } = await supabase.from("documents").insert({
    organization_id: membership.organizationId,
    vehicle_id: parsed.data.vehicleId,
    kind: parsed.data.kind,
    path: input.path,
    file_name: parsed.data.fileName,
    mime_type: checked.mime,
    size_bytes: checked.size,
    sha256: checked.sha256,
    driver_visible: parsed.data.driverVisible,
    uploaded_by: user.id,
  });
  if (error) {
    await removeObject(input.path);
    console.error("document insert failed", error.code, error.message);
    return { ok: false, error: "We couldn't save this file. Please try again." };
  }
  revalidatePath(`/fleet/${parsed.data.vehicleId}`);
  revalidatePath("/documents");
  return { ok: true };
}

/** Archives (hides) a document. The stored file is kept for the record. */
export async function archiveDocument(documentId: string) {
  const { membership } = await requireCapability("vehicles.write");
  const supabase = await createClient();
  const { data } = await supabase
    .from("documents")
    .update({ archived_at: new Date().toISOString() })
    .eq("id", z.uuid().parse(documentId))
    .eq("organization_id", membership.organizationId)
    .select("vehicle_id")
    .maybeSingle();
  if (data?.vehicle_id) revalidatePath(`/fleet/${data.vehicle_id}`);
  revalidatePath("/documents");
}
