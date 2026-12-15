import type { Metadata } from "next";
import Link from "next/link";
import { FileText, FolderOpen } from "lucide-react";
import { requireCapability } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { DOCUMENT_KIND_LABELS } from "@/lib/fleet";

export const metadata: Metadata = { title: "Documents" };

export default async function DocumentsPage() {
  const { membership } = await requireCapability("documents.read");
  const supabase = await createClient();
  // RLS narrows this for drivers to files shared with them.
  const { data: docs, error } = await supabase
    .from("documents")
    .select("id, kind, file_name, size_bytes, created_at, vehicle_id, vehicles(unit_number)")
    .eq("organization_id", membership.organizationId)
    .is("archived_at", null)
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw new Error("Couldn't load documents");

  return (
    <div className="mx-auto grid max-w-5xl gap-6">
      <div>
        <h1 className="text-3xl font-extrabold">Documents</h1>
        <p className="mt-1 text-muted-foreground">Registration, insurance and photos across your fleet. Files are stored privately and open through links that expire after 5 minutes.</p>
      </div>
      {docs.length === 0 ? (
        <div className="grid place-items-center rounded-2xl border border-dashed bg-card px-6 py-16 text-center">
          <div className="grid size-14 place-items-center rounded-2xl bg-primary/12 text-primary">
            <FolderOpen className="size-7" aria-hidden />
          </div>
          <h2 className="mt-5 text-xl font-bold">No documents yet</h2>
          <p className="mt-2 max-w-md text-muted-foreground">Upload files from a vehicle&apos;s Documents tab.</p>
        </div>
      ) : (
        <ul className="divide-y rounded-2xl border bg-card">
          {docs.map((d) => (
            <li key={d.id} className="flex items-center gap-3 px-4 py-3 sm:px-6">
              <FileText className="size-5 shrink-0 text-muted-foreground" aria-hidden />
              <div className="min-w-0 flex-1">
                <a href={`/api/documents/${d.id}`} target="_blank" rel="noopener" className="block truncate font-medium text-primary hover:underline">
                  {d.file_name}
                </a>
                <p className="text-xs text-muted-foreground">
                  {DOCUMENT_KIND_LABELS[d.kind]} · {new Date(d.created_at).toLocaleDateString("en-US")}
                </p>
              </div>
              {d.vehicle_id && d.vehicles ? (
                <Link href={`/fleet/${d.vehicle_id}?tab=documents`} className="inline-flex min-h-11 shrink-0 items-center text-sm font-medium hover:underline">
                  Unit {d.vehicles.unit_number}
                </Link>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
