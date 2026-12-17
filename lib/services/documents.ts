import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { ALLOWED_UPLOAD_TYPES, MAX_UPLOAD_BYTES, type UploadMime } from "@/lib/fleet";
import { DEMO_ORG_ID } from "@/lib/demo";

export const BUCKET = "documents";
export const SIGNED_URL_SECONDS = 300;

/** Storage path for a new vehicle file. Always starts with the organization id (enforced by a DB check). */
export function vehiclePath(organizationId: string, vehicleId: string, mime: UploadMime) {
  return `${organizationId}/vehicles/${vehicleId}/${randomUUID()}.${ALLOWED_UPLOAD_TYPES[mime]}`;
}

/** Storage path for a repair photo. */
export function repairPath(organizationId: string, repairId: string, mime: UploadMime) {
  return `${organizationId}/repairs/${repairId}/${randomUUID()}.${ALLOWED_UPLOAD_TYPES[mime]}`;
}

/** Detects the real file type from its first bytes, ignoring the name and the browser's claim. */
export function sniffMime(bytes: Uint8Array): UploadMime | null {
  const starts = (...sig: number[]) => sig.every((b, i) => bytes[i] === b);
  if (starts(0x25, 0x50, 0x44, 0x46, 0x2d)) return "application/pdf"; // %PDF-
  if (starts(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
  if (starts(0x52, 0x49, 0x46, 0x46) && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) return "image/webp";
  return null;
}

export async function createUploadUrl(path: string) {
  // Callers turn uploads away in the demo with a friendly message; this is the backstop.
  if (path.startsWith(`${DEMO_ORG_ID}/`)) throw new Error("Uploads are turned off in the demo");
  const admin = createAdminClient();
  const { data, error } = await admin.storage.from(BUCKET).createSignedUploadUrl(path);
  if (error || !data) throw new Error("Couldn't prepare the upload");
  return data.token;
}

export type Inspected = { ok: true; mime: UploadMime; size: number; sha256: string } | { ok: false; reason: string };

/**
 * Re-reads an uploaded object and checks it really is an allowed type and size.
 * Removes the object when it fails, so nothing unverified stays in storage.
 */
export async function inspectUpload(path: string, claimedMime: UploadMime): Promise<Inspected> {
  const admin = createAdminClient();
  const { data, error } = await admin.storage.from(BUCKET).download(path);
  if (error || !data) return { ok: false, reason: "The upload didn't finish. Please try again." };
  const bytes = new Uint8Array(await data.arrayBuffer());
  const real = sniffMime(bytes);
  let reason: string | null = null;
  if (bytes.byteLength === 0) reason = "That file is empty.";
  else if (bytes.byteLength > MAX_UPLOAD_BYTES) reason = "Files must be 15 MB or smaller.";
  else if (!real || real !== claimedMime) reason = "The file's contents don't match its type. Upload a real PDF, JPEG, PNG or WebP file.";
  if (reason) {
    await admin.storage.from(BUCKET).remove([path]);
    return { ok: false, reason };
  }
  return { ok: true, mime: real!, size: bytes.byteLength, sha256: createHash("sha256").update(bytes).digest("hex") };
}

export async function removeObject(path: string) {
  await createAdminClient().storage.from(BUCKET).remove([path]);
}

/** Short-lived links. Call only after the caller has read the documents row through RLS. */
export async function signedUrls(paths: string[]): Promise<Record<string, string>> {
  if (paths.length === 0) return {};
  const { data } = await createAdminClient().storage.from(BUCKET).createSignedUrls(paths, SIGNED_URL_SECONDS);
  return Object.fromEntries((data ?? []).filter((d) => d.signedUrl && d.path).map((d) => [d.path!, d.signedUrl as string]));
}
