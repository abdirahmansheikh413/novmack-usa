"use server";

import { DEMO_OFF, isDemoOrg } from "@/lib/demo";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireMembership } from "@/lib/auth/guards";
import { allow } from "@/lib/services/rate-limit";
import { createUploadUrl, inspectUpload, removeObject } from "@/lib/services/documents";
import { formToObject, invalid, type FormState } from "@/lib/forms";
import { ALLOWED_UPLOAD_TYPES } from "@/lib/fleet";
import { invoiceFileSchema, receiptSchema, type InvoiceFile } from "@/lib/validation/invoices";

export type ReceiptTicket = { ok: true; path: string; token: string } | { ok: false; state: FormState; duplicate?: true };
export type ReceiptResult = { ok: true; id: string } | { ok: false; state: FormState; duplicate?: true };

const pathRe = /^[0-9a-f-]{36}\/receipts\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.(pdf|jpg|png|webp)$/;

/** Checks the form and the photo before anything is uploaded. Only drivers send receipts this way. */
async function check(fd: FormData, file: InvoiceFile | null) {
  const { user, membership } = await requireMembership();
  const values = formToObject(fd);
  if (membership.role !== "driver") return { error: { ok: false, message: "Office staff add receipts in Invoice Cloud.", values } satisfies FormState };
  const parsed = receiptSchema.safeParse(values);
  if (!parsed.success) return { error: invalid(parsed.error, values) };
  const meta = invoiceFileSchema.safeParse(file ?? {});
  if (!meta.success) return { error: { ok: false, fieldErrors: { photo: [file ? (meta.error.issues[0]?.message ?? "That file can't be uploaded") : "Add a photo of the receipt"] }, values } satisfies FormState };
  const supabase = await createClient();
  // Row-level security returns only vehicles assigned to this driver.
  const { data: vehicle } = await supabase.from("vehicles").select("id").eq("id", parsed.data.vehicleId).eq("organization_id", membership.organizationId).maybeSingle();
  if (!vehicle) return { error: { ok: false, fieldErrors: { vehicleId: ["Choose your vehicle"] }, values } satisfies FormState };
  return { user, membership, values, data: parsed.data, meta: meta.data, supabase };
}

export async function requestReceiptUpload(fd: FormData, file: InvoiceFile | null): Promise<ReceiptTicket> {
  const c = await check(fd, file);
  if ("error" in c) return { ok: false, state: c.error! };
  if (isDemoOrg(c.membership.organizationId)) return { ok: false, state: { ok: false, message: DEMO_OFF.upload, values: c.values } };
  // Drivers can read their own uploads, so a photo already sent is caught before uploading it again.
  const { data: same } = await c.supabase.from("documents").select("id").eq("uploaded_by", c.user.id).eq("kind", "receipt").eq("sha256", c.meta.sha256).limit(1);
  if (same?.length) return { ok: false, duplicate: true, state: { ok: false, message: "You already sent this receipt photo.", values: c.values } };
  if (!(await allow(`receipt:${c.user.id}`, 30, 3600))) return { ok: false, state: { ok: false, message: "Too many receipts in the last hour. Try again later.", values: c.values } };
  const path = `${c.membership.organizationId}/receipts/${c.data.vehicleId}/${randomUUID()}.${ALLOWED_UPLOAD_TYPES[c.meta.mimeType]}`;
  return { ok: true, path, token: await createUploadUrl(path) };
}

export async function submitReceipt(fd: FormData, uploaded: InvoiceFile & { path: string }): Promise<ReceiptResult> {
  const c = await check(fd, uploaded);
  const prefix = "error" in c ? null : `${c.membership.organizationId}/receipts/${c.data.vehicleId}/`;
  if ("error" in c || !prefix || !uploaded.path.startsWith(prefix) || !pathRe.test(uploaded.path)) {
    return { ok: false, state: "error" in c ? c.error! : { ok: false, message: "That upload isn't valid." } };
  }
  const fail = async (message: string, documentId?: string, duplicate?: true): Promise<ReceiptResult> => {
    if (documentId) await createAdminClient().from("documents").delete().eq("id", documentId);
    await removeObject(uploaded.path);
    return { ok: false, duplicate, state: { ok: false, message, values: c.values } };
  };

  const checked = await inspectUpload(uploaded.path, c.meta.mimeType);
  if (!checked.ok) return { ok: false, state: { ok: false, fieldErrors: { photo: [checked.reason] }, values: c.values } };
  if (checked.sha256 !== c.meta.sha256) return fail("The photo changed while uploading. Please try again.");

  const { data: doc, error: docErr } = await c.supabase
    .from("documents")
    .insert({
      organization_id: c.membership.organizationId,
      kind: "receipt",
      path: uploaded.path,
      file_name: c.meta.fileName,
      mime_type: checked.mime,
      size_bytes: checked.size,
      sha256: checked.sha256,
      vehicle_id: c.data.vehicleId,
      uploaded_by: c.user.id,
    })
    .select("id")
    .single();
  if (docErr || !doc) {
    console.error("receipt document insert failed", docErr?.code, docErr?.message);
    return fail("We couldn't save the photo. Please try again.");
  }

  const { data: id, error } = await c.supabase.rpc("submit_receipt", {
    p_document: doc.id,
    p_vehicle: c.data.vehicleId,
    p_merchant: c.data.merchant,
    p_date: c.data.date,
    p_amount_cents: c.data.amount,
    p_category: c.data.category,
    p_note: c.data.note ?? undefined,
  });
  if (error || !id) {
    console.error("submit_receipt failed", error?.code, error?.message);
    if (error?.code === "23505") return fail("This receipt was already sent.", doc.id, true);
    return fail("We couldn't send this receipt. Check your connection and try again.", doc.id);
  }
  revalidatePath("/driver");
  revalidatePath("/invoices");
  revalidatePath("/expenses");
  revalidatePath("/overview");
  return { ok: true, id };
}
