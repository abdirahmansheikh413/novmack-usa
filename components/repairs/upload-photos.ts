"use client";

import { createClient } from "@/lib/supabase/browser";
import { confirmRepairPhoto, requestRepairPhoto } from "@/app/(dashboard)/repairs/photo-actions";

/** Uploads photos one by one; returns the messages for any that failed. */
export async function uploadRepairPhotos(repairId: string, files: File[]): Promise<string[]> {
  const failures: string[] = [];
  const storage = createClient().storage.from("documents");
  for (const file of files) {
    const meta = { repairId, fileName: file.name.slice(0, 200) || "photo.jpg", mimeType: file.type as "image/jpeg", size: file.size };
    const ticket = await requestRepairPhoto(meta);
    if (!ticket.ok) {
      failures.push(`${file.name}: ${ticket.error}`);
      continue;
    }
    const { error } = await storage.uploadToSignedUrl(ticket.path, ticket.token, file, { contentType: file.type });
    if (error) {
      failures.push(`${file.name}: upload failed`);
      continue;
    }
    const done = await confirmRepairPhoto({ ...meta, path: ticket.path });
    if (!done.ok) failures.push(`${file.name}: ${done.error}`);
  }
  return failures;
}
