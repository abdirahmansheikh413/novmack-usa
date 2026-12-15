"use client";

import { useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/browser";
import { confirmUpload, requestUpload } from "@/app/(dashboard)/documents/actions";
import { ALLOWED_UPLOAD_TYPES, DOCUMENT_KIND_LABELS, MAX_UPLOAD_BYTES, VEHICLE_DOCUMENT_KINDS, type UploadMime } from "@/lib/fleet";
import { Button } from "@/components/ui/button";

const ACCEPT = Object.keys(ALLOWED_UPLOAD_TYPES).join(",");

/**
 * Uploads go straight from the browser to private storage with a one-time URL the server issued,
 * then the server re-reads the file to check its real type before recording it.
 */
export function DocumentUploader({ vehicleId }: { vehicleId: string }) {
  const router = useRouter();
  const id = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState<(typeof VEHICLE_DOCUMENT_KINDS)[number]>("vehicle_photo");
  const [driverVisible, setDriverVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload() {
    const file = fileRef.current?.files?.[0];
    setError(null);
    if (!file) return setError("Choose a file first.");
    if (!(file.type in ALLOWED_UPLOAD_TYPES)) return setError("Upload a PDF, JPEG, PNG or WebP file.");
    if (file.size > MAX_UPLOAD_BYTES) return setError("Files must be 15 MB or smaller.");

    setBusy(true);
    try {
      const request = { vehicleId, kind, fileName: file.name.slice(0, 200), mimeType: file.type as UploadMime, size: file.size, driverVisible };
      const ticket = await requestUpload(request);
      if (!ticket.ok) return setError(ticket.error);
      const { error: upErr } = await createClient().storage.from("documents").uploadToSignedUrl(ticket.path, ticket.token, file, { contentType: file.type });
      if (upErr) return setError("The upload failed. Check your connection and try again.");
      const done = await confirmUpload({ ...request, path: ticket.path });
      if (!done.ok) return setError(done.error ?? "The upload failed.");
      toast.success(`${file.name} uploaded`);
      if (fileRef.current) fileRef.current.value = "";
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-4 rounded-2xl border border-dashed bg-muted/40 p-4 sm:p-5">
      <div className="grid gap-4 sm:grid-cols-[1fr_12rem]">
        <div className="grid gap-1.5">
          <label htmlFor={`${id}-file`} className="text-sm font-medium">
            File
          </label>
          <input
            ref={fileRef}
            id={`${id}-file`}
            type="file"
            accept={ACCEPT}
            aria-describedby={`${id}-hint`}
            className="min-h-11 rounded-lg border border-input bg-background px-3 py-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-primary/10 file:px-3 file:py-1.5 file:font-medium file:text-primary dark:bg-input/30"
          />
          <p id={`${id}-hint`} className="text-sm text-muted-foreground">
            PDF, JPEG, PNG or WebP, up to 15 MB. On a phone you can take a photo.
          </p>
        </div>
        <div className="grid content-start gap-1.5">
          <label htmlFor={`${id}-kind`} className="text-sm font-medium">
            Type
          </label>
          <select
            id={`${id}-kind`}
            value={kind}
            onChange={(e) => setKind(e.target.value as typeof kind)}
            className="h-11 rounded-lg border border-input bg-background px-3 text-base dark:bg-input/30"
          >
            {VEHICLE_DOCUMENT_KINDS.map((k) => (
              <option key={k} value={k}>
                {DOCUMENT_KIND_LABELS[k]}
              </option>
            ))}
          </select>
        </div>
      </div>
      <label className="flex min-h-11 items-center gap-3 text-sm">
        <input type="checkbox" checked={driverVisible} onChange={(e) => setDriverVisible(e.target.checked)} className="size-5 accent-[var(--primary)]" />
        Visible to the driver assigned to this vehicle
      </label>
      {error ? (
        <p role="alert" className="rounded-lg bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}
      <Button type="button" size="lg" className="h-11 sm:justify-self-start" onClick={upload} disabled={busy}>
        {busy ? <Loader2 className="animate-spin" aria-hidden /> : <Upload aria-hidden />}
        {busy ? "Uploading…" : "Upload"}
      </Button>
    </div>
  );
}
