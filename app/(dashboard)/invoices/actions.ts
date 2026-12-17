"use server";

import { DEMO_OFF, isDemoOrg } from "@/lib/demo";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireCapability } from "@/lib/auth/guards";
import { allow } from "@/lib/services/rate-limit";
import { createUploadUrl, inspectUpload, removeObject } from "@/lib/services/documents";
import { formToObject, invalid, type FormState } from "@/lib/forms";
import { ALLOWED_UPLOAD_TYPES } from "@/lib/fleet";
import { formatCents } from "@/lib/money";
import { shortDate, sumLines } from "@/lib/invoices";
import { invoiceFileSchema, invoiceSchema, paidSchema, voidSchema, type InvoiceFile, type InvoiceInput } from "@/lib/validation/invoices";

const uuid = z.uuid();
type Supabase = Awaited<ReturnType<typeof createClient>>;

export type PrepareResult =
  | { ok: false; state: FormState }
  | { ok: true; warning?: string; upload?: { path: string; token: string } };
export type SaveResult = { ok: true; id: string } | { ok: false; state: FormState };

const invoicePathRe = /^[0-9a-f-]{36}\/invoices\/[0-9a-f-]{36}\.(pdf|jpg|png|webp)$/;

/** The vendor's display name: the chosen shop's name, or what was typed. */
async function vendorNameFor(supabase: Supabase, org: string, d: InvoiceInput): Promise<string | null> {
  if (!d.vendorId) return d.vendorName ?? null;
  const { data } = await supabase.from("vendors").select("name").eq("id", d.vendorId).eq("organization_id", org).maybeSingle();
  return data?.name ?? null;
}

function totalOf(d: InvoiceInput) {
  const s = d.items.length ? sumLines(d.items) : { labor: d.labor ?? 0, parts: d.parts ?? 0, other: d.other ?? 0 };
  return s.labor + s.parts + s.other + (d.tax ?? 0);
}

const describe = (r: { id: string; vendor_name: string; invoice_number: string | null; invoice_date: string; total_cents: number | null }) =>
  `${r.vendor_name}${r.invoice_number ? ` #${r.invoice_number}` : ""}, ${shortDate(r.invoice_date)}, ${formatCents(r.total_cents)}`;

/**
 * Duplicate checks, strongest first:
 * the same file (blocked) → the same vendor + invoice number (blocked) → same vendor, date and total (warning).
 * The first two are also unique indexes in the database, so a race between two people still can't file both.
 */
async function duplicates(supabase: Supabase, org: string, opts: { sha256?: string; vendorName: string; number?: string; date: string; total: number; excludeId?: string | null }) {
  const base = () => {
    let q = supabase.from("invoices").select("id, vendor_name, invoice_number, invoice_date, total_cents").eq("organization_id", org).neq("status", "void").limit(5);
    if (opts.excludeId) q = q.neq("id", opts.excludeId);
    return q;
  };
  if (opts.sha256) {
    const { data } = await base().eq("file_sha256", opts.sha256);
    if (data?.[0]) return { block: `This file is already in Invoice Cloud: ${describe(data[0])}.`, id: data[0].id };
  }
  const { data: sameVendor } = await base().ilike("vendor_name", opts.vendorName.replace(/[%_\\]/g, "\\$&"));
  if (opts.number) {
    const hit = sameVendor?.find((r) => r.invoice_number?.trim().toLowerCase() === opts.number!.trim().toLowerCase());
    if (hit) return { block: `Invoice #${hit.invoice_number} from ${hit.vendor_name} is already filed (${shortDate(hit.invoice_date)}, ${formatCents(hit.total_cents ?? 0)}).`, id: hit.id };
  }
  const similar = sameVendor?.find((r) => r.invoice_date === opts.date && (r.total_cents ?? 0) === opts.total);
  if (similar) return { warn: `Possible duplicate: ${describe(similar)} is already filed. Check it isn't the same bill.`, id: similar.id };
  return null;
}

/** Step 1 of saving: validate, check duplicates, and (if a file was chosen) hand back an upload ticket. */
export async function prepareInvoice(invoiceId: string | null, fd: FormData, file: InvoiceFile | null): Promise<PrepareResult> {
  const { user, membership } = await requireCapability("invoices.write");
  const values = formToObject(fd);
  const parsed = invoiceSchema.safeParse(values);
  if (!parsed.success) return { ok: false, state: invalid(parsed.error, values) };
  const supabase = await createClient();
  const org = membership.organizationId;
  const vendorName = await vendorNameFor(supabase, org, parsed.data);
  if (!vendorName) return { ok: false, state: { ok: false, fieldErrors: { vendorId: ["Choose a repair shop"] }, values } };

  let meta: z.output<typeof invoiceFileSchema> | null = null;
  if (file) {
    const f = invoiceFileSchema.safeParse(file);
    if (!f.success) return { ok: false, state: { ok: false, fieldErrors: { file: [f.error.issues[0]?.message ?? "That file can't be uploaded"] }, values } };
    meta = f.data;
  }
  const dup = await duplicates(supabase, org, {
    sha256: meta?.sha256,
    vendorName,
    number: parsed.data.invoiceNumber,
    date: parsed.data.invoiceDate,
    total: totalOf(parsed.data),
    excludeId: invoiceId,
  });
  if (dup && "block" in dup) return { ok: false, state: { ok: false, message: dup.block, values: { ...values, duplicateId: dup.id } } };
  if (dup && "warn" in dup && !parsed.data.confirmDuplicate) return { ok: true, warning: dup.warn };

  if (!meta) return { ok: true };
  if (isDemoOrg(org)) return { ok: false, state: { ok: false, message: DEMO_OFF.upload, values } };
  if (!(await allow(`upload:${user.id}`, 60, 3600))) return { ok: false, state: { ok: false, message: "Too many uploads in the last hour. Try again later.", values } };
  const path = `${org}/invoices/${randomUUID()}.${ALLOWED_UPLOAD_TYPES[meta.mimeType]}`;
  return { ok: true, upload: { path, token: await createUploadUrl(path) } };
}

/** Step 2: the file (if any) is in storage. Verify it, record it, then save the invoice and its lines in one call. */
export async function saveInvoice(invoiceId: string | null, fd: FormData, uploaded: (InvoiceFile & { path: string }) | null): Promise<SaveResult> {
  const { user, membership } = await requireCapability("invoices.write");
  const values = formToObject(fd);
  const fail = (message: string): SaveResult => ({ ok: false, state: { ok: false, message, values } });
  const parsed = invoiceSchema.safeParse(values);
  const org = membership.organizationId;
  if (!parsed.success || (invoiceId && !uuid.safeParse(invoiceId).success)) {
    if (uploaded && invoicePathRe.test(uploaded.path) && uploaded.path.startsWith(`${org}/`)) await removeObject(uploaded.path);
    return parsed.success ? fail("Invoice not found.") : { ok: false, state: invalid(parsed.error, values) };
  }
  const d = parsed.data;
  const supabase = await createClient();
  const vendorName = await vendorNameFor(supabase, org, d);

  let documentId: string | null = null;
  if (uploaded) {
    const meta = invoiceFileSchema.safeParse(uploaded);
    if (!meta.success || !invoicePathRe.test(uploaded.path) || !uploaded.path.startsWith(`${org}/invoices/`)) return fail("That upload isn't valid.");
    const checked = await inspectUpload(uploaded.path, meta.data.mimeType);
    if (!checked.ok) return { ok: false, state: { ok: false, fieldErrors: { file: [checked.reason] }, values } };
    if (checked.sha256 !== meta.data.sha256) {
      await removeObject(uploaded.path);
      return fail("The file changed while uploading. Please try again.");
    }
    const { data: doc, error } = await supabase
      .from("documents")
      .insert({
        organization_id: org,
        kind: "invoice_original",
        path: uploaded.path,
        file_name: meta.data.fileName,
        mime_type: checked.mime,
        size_bytes: checked.size,
        sha256: checked.sha256,
        vehicle_id: d.vehicleId,
        uploaded_by: user.id,
      })
      .select("id")
      .single();
    if (error || !doc) {
      await removeObject(uploaded.path);
      console.error("invoice document insert failed", error?.code, error?.message);
      return fail("We couldn't save the file. Please try again.");
    }
    documentId = doc.id;
  }

  const { data: id, error } = await supabase.rpc("save_invoice", {
    p_id: invoiceId as string,
    p_data: {
      organization_id: org,
      category: d.category,
      vendor_id: d.vendorId,
      vendor_name: vendorName,
      invoice_number: d.invoiceNumber ?? null,
      invoice_date: d.invoiceDate,
      due_on: d.dueOn ?? null,
      vehicle_id: d.vehicleId,
      repair_request_id: d.repairId,
      labor_cents: d.labor ?? 0,
      parts_cents: d.parts ?? 0,
      other_cents: d.other ?? 0,
      tax_cents: d.tax ?? 0,
      status: invoiceId ? undefined : d.status,
      paid_on: invoiceId ? undefined : d.status === "paid" ? (d.paidOn ?? null) : null,
      document_id: documentId,
      notes: d.notes ?? null,
    },
    p_items: d.items.map((l) => ({ kind: l.kind, description: l.description, quantity: l.quantity, unit_price_cents: l.unitPriceCents })),
  });
  if (error || !id) {
    if (documentId && uploaded) {
      // The invoice wasn't saved: don't leave its file behind.
      await createAdminClient().from("documents").delete().eq("id", documentId);
      await removeObject(uploaded.path);
    }
    console.error("save_invoice failed", error?.code, error?.message);
    if (error?.code === "23505") return fail(error.message.includes("file") ? "This file is already in Invoice Cloud." : "That invoice number from this vendor is already filed.");
    if (error?.code === "P0001") return fail(error.message);
    return fail("We couldn't save this invoice. Please try again.");
  }

  refresh(id, d.vehicleId, d.repairId);
  return { ok: true, id };
}

function refresh(id: string, vehicleId?: string | null, repairId?: string | null) {
  revalidatePath("/invoices");
  revalidatePath(`/invoices/${id}`);
  revalidatePath("/expenses");
  revalidatePath("/overview");
  revalidatePath("/documents");
  if (vehicleId) revalidatePath(`/fleet/${vehicleId}`);
  if (repairId) revalidatePath(`/repairs/${repairId}`);
}

async function update(id: string, patch: { status?: "paid" | "unpaid" | "void"; paid_on?: string | null; void_reason?: string; needs_review?: boolean }): Promise<FormState> {
  const { membership } = await requireCapability("invoices.write");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("invoices")
    .update(patch)
    .eq("id", uuid.parse(id))
    .eq("organization_id", membership.organizationId)
    .select("vehicle_id, repair_request_id")
    .maybeSingle();
  if (error || !data) {
    console.error("invoice update failed", error?.code, error?.message);
    return { ok: false, message: error?.code === "P0001" ? error.message : "We couldn't update this invoice." };
  }
  refresh(id, data.vehicle_id, data.repair_request_id);
  return { ok: true, message: "Saved." };
}

export async function markPaid(id: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const values = formToObject(fd);
  const parsed = paidSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  return update(id, { status: "paid", paid_on: parsed.data.paidOn });
}

export async function markUnpaid(id: string): Promise<FormState> {
  return update(id, { status: "unpaid", paid_on: null });
}

export async function voidInvoice(id: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const values = formToObject(fd);
  const parsed = voidSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  return update(id, { status: "void", void_reason: parsed.data.reason });
}

export async function markReviewed(id: string): Promise<FormState> {
  return update(id, { needs_review: false });
}
