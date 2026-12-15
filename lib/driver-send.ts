"use client";

/**
 * Sends a driver's repair report or receipt. Used both by the forms (straight away) and by the
 * outbox (later, when the phone is back online), so both take exactly the same path to the server.
 *
 * Progress is written onto the item as each step finishes. If the connection drops partway, the
 * caller saves the item to the outbox and the next attempt carries on from there.
 */
import { findMyReport, reportRepair } from "@/app/driver/actions";
import { requestReceiptUpload, submitReceipt } from "@/app/driver/receipt-actions";
import { confirmRepairPhoto, requestRepairPhoto } from "@/app/(dashboard)/repairs/photo-actions";
import { createClient } from "@/lib/supabase/browser";
import type { FormState } from "@/lib/forms";
import type { INVOICE_FILE_TYPES } from "@/lib/invoices";
import { isNetworkError, type OutboxItem } from "@/lib/outbox";

export type SendResult =
  | { result: "sent"; repairId?: string; photosFailed?: number; alreadySent?: boolean }
  | { result: "rejected"; state: FormState }
  | { result: "offline" };

class Offline extends Error {}

const online = () => (typeof navigator === "undefined" ? true : navigator.onLine);

function formData(fields: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
}

/** Storage uploads report failures as a value, not an exception. */
function uploadFailed(error: unknown): never | false {
  const original = (error as { originalError?: unknown })?.originalError ?? error;
  if (isNetworkError(original, online())) throw new Offline();
  return false;
}

export async function sendItem(item: OutboxItem, onStep?: (label: string) => void): Promise<SendResult> {
  try {
    return item.type === "report" ? await sendReport(item, onStep) : await sendReceipt(item, onStep);
  } catch (err) {
    if (err instanceof Offline || isNetworkError(err, online())) return { result: "offline" };
    throw err;
  }
}

async function sendReport(item: OutboxItem, onStep?: (label: string) => void): Promise<SendResult> {
  if (!online()) throw new Offline();
  if (!item.repairId && item.attempts > 0) {
    // An earlier try may have reached the server even though the answer never came back.
    item.repairId = (await findMyReport({ vehicleId: item.fields.vehicleId ?? "", title: (item.fields.title ?? "").trim(), since: item.createdAt })) ?? undefined;
  }
  if (!item.repairId) {
    onStep?.("Sending…");
    const res = await reportRepair({ ok: false }, formData(item.fields));
    if (!res.ok || !res.repairId) return { result: "rejected", state: res };
    item.repairId = res.repairId;
  }

  const storage = createClient().storage.from("documents");
  let failed = item.photosFailed ?? 0;
  while (item.files.length) {
    const file = item.files[0];
    onStep?.(`Uploading ${item.files.length === 1 ? "photo" : `${item.files.length} photos`}…`);
    const meta = { repairId: item.repairId, fileName: file.name.slice(0, 200) || "photo.jpg", mimeType: file.type as "image/jpeg", size: file.blob.size };
    const ticket = await requestRepairPhoto(meta);
    let ok = ticket.ok;
    if (ticket.ok) {
      const { error } = await storage.uploadToSignedUrl(ticket.path, ticket.token, file.blob, { contentType: file.type });
      ok = error ? uploadFailed(error) : (await confirmRepairPhoto({ ...meta, path: ticket.path })).ok;
    }
    if (!ok) failed++;
    item.files.shift();
    item.photosFailed = failed;
  }
  return { result: "sent", repairId: item.repairId, photosFailed: failed };
}

async function sendReceipt(item: OutboxItem, onStep?: (label: string) => void): Promise<SendResult> {
  if (!online()) throw new Offline();
  const file = item.files[0];
  if (!file || !item.sha256) return { result: "rejected", state: { ok: false, fieldErrors: { photo: ["Add a photo of the receipt"] } } };
  const fd = formData(item.fields);
  const meta = { fileName: file.name.slice(0, 200) || "receipt.jpg", mimeType: file.type as (typeof INVOICE_FILE_TYPES)[number], size: file.blob.size, sha256: item.sha256 };

  if (item.uploadedPath) {
    // The photo is already uploaded; just file it.
    onStep?.("Sending…");
    const done = await submitReceipt(fd, { ...meta, path: item.uploadedPath });
    if (done.ok) return { result: "sent" };
    if (done.duplicate) return { result: "sent", alreadySent: true };
    item.uploadedPath = undefined; // the server removed the upload; start over below
  }

  onStep?.("Checking…");
  const ticket = await requestReceiptUpload(fd, meta);
  if (!ticket.ok) return ticket.duplicate ? { result: "sent", alreadySent: true } : { result: "rejected", state: ticket.state };
  onStep?.("Uploading photo…");
  const { error } = await createClient().storage.from("documents").uploadToSignedUrl(ticket.path, ticket.token, file.blob, { contentType: file.type });
  if (error && !uploadFailed(error)) return { result: "rejected", state: { ok: false, message: "The upload failed. Please try again." } };
  item.uploadedPath = ticket.path;
  onStep?.("Sending…");
  const done = await submitReceipt(fd, { ...meta, path: ticket.path });
  if (done.ok) return { result: "sent" };
  if (done.duplicate) return { result: "sent", alreadySent: true };
  item.uploadedPath = undefined;
  return { result: "rejected", state: done.state };
}
