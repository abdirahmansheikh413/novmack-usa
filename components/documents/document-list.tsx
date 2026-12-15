import { FileText } from "lucide-react";
import { DOCUMENT_KIND_LABELS, type DocumentKind } from "@/lib/fleet";
import { ArchiveDocumentButton } from "./archive-document-button";

export type DocRow = { id: string; kind: DocumentKind; file_name: string; mime_type: string; size_bytes: number; created_at: string; driver_visible: boolean; path: string };

const kb = (n: number) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

/** Photos show as thumbnails (short-lived signed URLs); other files as rows. */
export function DocumentList({ docs, thumbs, canManage }: { docs: DocRow[]; thumbs: Record<string, string>; canManage: boolean }) {
  if (docs.length === 0) return <p className="rounded-xl border border-dashed px-4 py-8 text-center text-muted-foreground">No files yet.</p>;
  const photos = docs.filter((d) => d.mime_type.startsWith("image/") && thumbs[d.path]);
  const files = docs.filter((d) => !photos.includes(d));
  return (
    <div className="grid gap-6">
      {photos.length ? (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" aria-label="Photos">
          {photos.map((d) => (
            <li key={d.id} className="overflow-hidden rounded-xl border bg-card">
              <a href={`/api/documents/${d.id}`} target="_blank" rel="noopener" className="block">
                {/* eslint-disable-next-line @next/next/no-img-element -- signed, expiring URL; not for the image optimizer */}
                <img src={thumbs[d.path]} alt={`${DOCUMENT_KIND_LABELS[d.kind]}: ${d.file_name}`} className="aspect-[4/3] w-full object-cover" loading="lazy" />
              </a>
              <div className="flex items-center justify-between gap-2 p-2 text-xs">
                <span className="truncate">{DOCUMENT_KIND_LABELS[d.kind]}</span>
                {canManage ? <ArchiveDocumentButton id={d.id} name={d.file_name} /> : null}
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      {files.length ? (
        <ul className="divide-y rounded-xl border bg-card" aria-label="Files">
          {files.map((d) => (
            <li key={d.id} className="flex items-center gap-3 px-4 py-3">
              <FileText className="size-5 shrink-0 text-muted-foreground" aria-hidden />
              <div className="min-w-0 flex-1">
                <a href={`/api/documents/${d.id}`} target="_blank" rel="noopener" className="block truncate font-medium text-primary hover:underline">
                  {d.file_name}
                </a>
                <p className="text-xs text-muted-foreground">
                  {DOCUMENT_KIND_LABELS[d.kind]} · {kb(d.size_bytes)} · {new Date(d.created_at).toLocaleDateString("en-US")}
                  {d.driver_visible ? " · shared with driver" : ""}
                </p>
              </div>
              {canManage ? <ArchiveDocumentButton id={d.id} name={d.file_name} /> : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
