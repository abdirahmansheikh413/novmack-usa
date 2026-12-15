import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Pencil } from "lucide-react";
import { requireCapability } from "@/lib/auth/guards";
import { can } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { CATEGORY_LABELS, miles } from "@/lib/fleet";
import { signedUrls } from "@/lib/services/documents";
import { StatusBadge } from "@/components/fleet/status-badge";
import { ArchiveButton, AssignForm, MileageForm } from "@/components/fleet/vehicle-controls";
import { DocumentList } from "@/components/documents/document-list";
import { DocumentUploader } from "@/components/documents/uploader";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { assignDriver, logMileage, setArchived } from "../actions";
import { VehicleMaintenance } from "@/components/maintenance/vehicle-maintenance";
import { RepairStatusBadge } from "@/components/repairs/repair-status-badge";
import { formatCents } from "@/lib/money";
import { PRIORITY_LABELS, repairNumber } from "@/lib/repairs";
import { CATEGORY_LABELS as EXPENSE_LABELS, shortDate } from "@/lib/invoices";
import { InvoiceStatusBadge } from "@/components/invoices/invoice-status-badge";

export const metadata: Metadata = { title: "Vehicle" };

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "documents", label: "Documents" },
  { id: "mileage", label: "Mileage" },
  { id: "drivers", label: "Drivers" },
  { id: "repairs", label: "Repairs" },
  { id: "maintenance", label: "Maintenance" },
  { id: "invoices", label: "Invoices" },
] as const;
type Tab = (typeof TABS)[number]["id"];

const date = (d: string) => new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

export default async function VehiclePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const { membership } = await requireCapability("vehicles.read");
  const { id } = await params;
  const requested = (await searchParams).tab;
  const tab: Tab = TABS.find((t) => t.id === requested)?.id ?? "overview";
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();

  const supabase = await createClient();
  const { data: v } = await supabase.from("vehicles").select("*").eq("id", id).maybeSingle();
  if (!v) notFound(); // RLS hides other organizations' vehicles, so this is also the "no access" path.

  const canWrite = can(membership.role, "vehicles.write");
  const canAssign = can(membership.role, "drivers.manage");
  const archived = Boolean(v.archived_at);

  const { data: assignments } = await supabase
    .from("driver_assignments")
    .select("id, starts_at, ends_at, driver_id, drivers(full_name)")
    .eq("vehicle_id", id)
    .order("starts_at", { ascending: false });
  const current = assignments?.find((a) => !a.ends_at);

  return (
    <div className="mx-auto grid max-w-5xl grid-cols-[minmax(0,1fr)] gap-6">
      <div>
        <Link href="/fleet" className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden /> Fleet
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-3xl font-extrabold">Unit {v.unit_number}</h1>
              <StatusBadge status={v.status} />
            </div>
            <p className="mt-1 text-lg text-muted-foreground">
              {v.year} {v.make} {v.model} · {CATEGORY_LABELS[v.category]}
            </p>
          </div>
          {canWrite ? (
            <div className="flex flex-wrap gap-2">
              {!archived ? (
                <Link href={`/fleet/${id}/edit`} className={buttonVariants({ variant: "outline", size: "lg", className: "h-11" })}>
                  <Pencil aria-hidden /> Edit
                </Link>
              ) : null}
              <ArchiveButton archived={archived} onToggle={setArchived.bind(null, id, !archived)} />
            </div>
          ) : null}
        </div>
      </div>

      <nav aria-label="Vehicle sections" className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <ul className="flex min-w-max gap-1 border-b">
          {TABS.map((t) => (
            <li key={t.id}>
              <Link
                href={t.id === "overview" ? `/fleet/${id}` : `/fleet/${id}?tab=${t.id}`}
                aria-current={tab === t.id ? "page" : undefined}
                className={cn(
                  "-mb-px inline-flex min-h-11 items-center border-b-2 px-3 text-sm font-medium",
                  tab === t.id ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {t.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {tab === "overview" ? (
        <section aria-label="Overview" className="grid gap-6 lg:grid-cols-[2fr_1fr]">
          <dl className="grid gap-x-8 gap-y-4 rounded-2xl border bg-card p-6 sm:grid-cols-2">
            {[
              ["VIN", v.vin ?? "—"],
              ["Odometer", miles(v.odometer_miles)],
              ["Engine", v.engine_type ?? "—"],
              ["License plate", v.license_plate ? `${v.license_plate}${v.license_state ? ` (${v.license_state})` : ""}` : "—"],
              ["Added", date(v.created_at)],
              ["Last updated", date(v.updated_at)],
            ].map(([k, val]) => (
              <div key={k}>
                <dt className="text-sm text-muted-foreground">{k}</dt>
                <dd className={cn("font-medium break-words", k === "VIN" && "font-mono")}>{val}</dd>
              </div>
            ))}
            {v.notes ? (
              <div className="sm:col-span-2">
                <dt className="text-sm text-muted-foreground">Notes</dt>
                <dd className="whitespace-pre-wrap">{v.notes}</dd>
              </div>
            ) : null}
          </dl>
          <div className="rounded-2xl border bg-card p-6">
            <h2 className="text-sm text-muted-foreground">Current driver</h2>
            <p className="mt-1 text-lg font-bold">{current?.drivers?.full_name ?? "Unassigned"}</p>
            {current ? <p className="text-sm text-muted-foreground">since {date(current.starts_at)}</p> : null}
            {canAssign && !archived ? (
              <Link href={`/fleet/${id}?tab=drivers`} className="mt-3 inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline">
                Change assignment
              </Link>
            ) : null}
          </div>
        </section>
      ) : null}

      {tab === "documents" ? <DocumentsTab vehicleId={id} canWrite={canWrite && !archived} /> : null}
      {tab === "mileage" ? <MileageTab vehicleId={id} odometer={v.odometer_miles} canLog={canWrite && !archived} /> : null}

      {tab === "drivers" ? (
        <section aria-label="Drivers" className="grid gap-6">
          {canAssign && !archived ? <AssignTab vehicleId={id} organizationId={membership.organizationId} currentDriverId={current?.driver_id} /> : null}
          <div className="rounded-2xl border bg-card">
            <h2 className="border-b px-6 py-4 text-lg font-bold">Assignment history</h2>
            {assignments?.length ? (
              <ul className="divide-y">
                {assignments.map((a) => (
                  <li key={a.id} className="flex flex-wrap justify-between gap-2 px-6 py-3">
                    <span className="font-medium">{a.drivers?.full_name ?? "Former driver"}</span>
                    <span className="text-sm text-muted-foreground">
                      {date(a.starts_at)} – {a.ends_at ? date(a.ends_at) : "present"}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-6 py-8 text-center text-muted-foreground">This vehicle has never been assigned.</p>
            )}
          </div>
        </section>
      ) : null}

      {tab === "repairs" ? <RepairsTab vehicleId={id} canReport={can(membership.role, "repairs.manage") && !archived} /> : null}
      {tab === "maintenance" ? (
        <VehicleMaintenance vehicleId={id} organizationId={membership.organizationId} odometer={v.odometer_miles} canWrite={can(membership.role, "maintenance.write") && !archived} />
      ) : null}

      {tab === "invoices" ? <InvoicesTab vehicleId={id} canRead={can(membership.role, "invoices.read")} canWrite={can(membership.role, "invoices.write") && !archived} /> : null}
    </div>
  );
}

async function DocumentsTab({ vehicleId, canWrite }: { vehicleId: string; canWrite: boolean }) {
  const supabase = await createClient();
  const { data: docs } = await supabase
    .from("documents")
    .select("id, kind, file_name, mime_type, size_bytes, created_at, driver_visible, path")
    .eq("vehicle_id", vehicleId)
    .is("archived_at", null)
    .order("created_at", { ascending: false });
  const thumbs = await signedUrls((docs ?? []).filter((d) => d.mime_type.startsWith("image/")).map((d) => d.path));
  return (
    <section aria-label="Documents" className="grid gap-6">
      {canWrite ? <DocumentUploader vehicleId={vehicleId} /> : null}
      <DocumentList docs={docs ?? []} thumbs={thumbs} canManage={canWrite} />
    </section>
  );
}

async function MileageTab({ vehicleId, odometer, canLog }: { vehicleId: string; odometer: number; canLog: boolean }) {
  const supabase = await createClient();
  const { data: logs } = await supabase
    .from("mileage_logs")
    .select("id, odometer_miles, note, recorded_at, profiles!mileage_logs_recorded_by_fkey(full_name)")
    .eq("vehicle_id", vehicleId)
    .order("recorded_at", { ascending: false })
    .limit(50);
  return (
    <section aria-label="Mileage" className="grid gap-6">
      {canLog ? (
        <div className="rounded-2xl border bg-card p-6">
          <h2 className="mb-1 text-lg font-bold">Record a reading</h2>
          <p className="mb-4 text-sm text-muted-foreground">Current odometer: {miles(odometer)}</p>
          <MileageForm action={logMileage.bind(null, vehicleId)} current={odometer} />
        </div>
      ) : null}
      <div className="rounded-2xl border bg-card">
        <h2 className="border-b px-6 py-4 text-lg font-bold">History</h2>
        {logs?.length ? (
          <ul className="divide-y">
            {logs.map((l) => (
              <li key={l.id} className="flex flex-wrap items-baseline justify-between gap-2 px-6 py-3">
                <span className="font-semibold tabular-nums">{miles(l.odometer_miles)}</span>
                <span className="text-sm text-muted-foreground">
                  {date(l.recorded_at)}
                  {l.profiles?.full_name ? ` · ${l.profiles.full_name}` : ""}
                  {l.note ? ` · ${l.note}` : ""}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-6 py-8 text-center text-muted-foreground">No readings recorded yet.</p>
        )}
      </div>
    </section>
  );
}

async function AssignTab({ vehicleId, organizationId, currentDriverId }: { vehicleId: string; organizationId: string; currentDriverId?: string }) {
  const supabase = await createClient();
  const { data: drivers } = await supabase
    .from("drivers")
    .select("id, full_name")
    .eq("organization_id", organizationId)
    .eq("status", "active")
    .is("archived_at", null)
    .order("full_name");
  return (
    <div className="rounded-2xl border bg-card p-6">
      {drivers?.length ? (
        <AssignForm action={assignDriver.bind(null, vehicleId)} drivers={drivers.map((d) => ({ id: d.id, name: d.full_name }))} currentDriverId={currentDriverId} />
      ) : (
        <p className="text-muted-foreground">
          No active drivers yet.{" "}
          <Link href="/drivers" className="font-medium text-primary hover:underline">
            Add a driver
          </Link>
        </p>
      )}
    </div>
  );
}

async function RepairsTab({ vehicleId, canReport }: { vehicleId: string; canReport: boolean }) {
  const supabase = await createClient();
  // Accountants and managers see this list; RLS returns nothing to roles without repair access.
  const { data: repairs } = await supabase
    .from("repair_requests")
    .select("id, number, title, status, priority, created_at, completed_at, actual_cost_cents, estimated_cost_cents, vendors(name)")
    .eq("vehicle_id", vehicleId)
    .order("created_at", { ascending: false });
  const spent = (repairs ?? []).filter((r) => r.status === "completed").reduce((t, r) => t + (r.actual_cost_cents ?? 0), 0);
  return (
    <section aria-label="Repairs" className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted-foreground">
          {repairs?.length ?? 0} {repairs?.length === 1 ? "repair" : "repairs"} · {formatCents(spent)} on completed repairs
        </p>
        {canReport ? (
          <Link href={`/repairs/new?vehicle=${vehicleId}`} className={buttonVariants({ size: "lg", className: "h-11" })}>
            Report a problem
          </Link>
        ) : null}
      </div>
      {repairs?.length ? (
        <ul className="divide-y rounded-2xl border bg-card">
          {repairs.map((r) => (
            <li key={r.id}>
              <Link href={`/repairs/${r.id}`} className="flex flex-wrap items-center justify-between gap-2 px-6 py-3 hover:bg-muted/40">
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{r.title}</span>
                  <span className="block text-sm text-muted-foreground">
                    {repairNumber(r.number)} · {date(r.created_at)} · {PRIORITY_LABELS[r.priority]}
                    {r.vendors?.name ? ` · ${r.vendors.name}` : ""}
                    {r.actual_cost_cents !== null ? ` · ${formatCents(r.actual_cost_cents)}` : ""}
                  </span>
                </span>
                <RepairStatusBadge status={r.status} />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-2xl border border-dashed bg-card px-6 py-10 text-center text-muted-foreground">No repairs for this vehicle.</p>
      )}
    </section>
  );
}

async function InvoicesTab({ vehicleId, canRead, canWrite }: { vehicleId: string; canRead: boolean; canWrite: boolean }) {
  if (!canRead) return <p className="rounded-2xl border border-dashed bg-card px-6 py-10 text-center text-muted-foreground">Invoices are visible to owners, managers and accountants.</p>;
  const supabase = await createClient();
  const { data: invoices } = await supabase
    .from("invoices")
    .select("id, kind, category, vendor_name, invoice_number, invoice_date, total_cents, status, needs_review")
    .eq("vehicle_id", vehicleId)
    .order("invoice_date", { ascending: false })
    .limit(200);
  const counted = (invoices ?? []).filter((i) => i.status !== "void");
  const total = counted.reduce((t, i) => t + (i.total_cents ?? 0), 0);
  const unpaid = counted.filter((i) => i.status === "unpaid").reduce((t, i) => t + (i.total_cents ?? 0), 0);
  return (
    <section aria-label="Invoices" className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted-foreground">
          {counted.length} {counted.length === 1 ? "invoice" : "invoices"} · {formatCents(total)} in total
          {unpaid ? ` · ${formatCents(unpaid)} unpaid` : ""} ·{" "}
          <Link href={`/expenses?vehicle=${vehicleId}`} className="text-primary underline-offset-4 hover:underline">
            See expenses
          </Link>
        </p>
        {canWrite ? (
          <Link href={`/invoices/new?vehicle=${vehicleId}`} className={buttonVariants({ size: "lg", className: "h-11" })}>
            Add invoice
          </Link>
        ) : null}
      </div>
      {invoices?.length ? (
        <ul className="divide-y rounded-2xl border bg-card">
          {invoices.map((i) => (
            <li key={i.id}>
              <Link href={`/invoices/${i.id}`} className="flex flex-wrap items-center justify-between gap-2 px-6 py-3 hover:bg-muted/40">
                <span className="min-w-0">
                  <span className="block truncate font-semibold">
                    {i.vendor_name}
                    {i.invoice_number ? <span className="font-normal text-muted-foreground"> #{i.invoice_number}</span> : null}
                  </span>
                  <span className="block text-sm text-muted-foreground">
                    {shortDate(i.invoice_date)} · {EXPENSE_LABELS[i.category]}
                    {i.kind === "receipt" ? " · driver receipt" : ""}
                    {i.needs_review ? " · needs review" : ""}
                  </span>
                </span>
                <span className="flex items-center gap-3">
                  <span className="font-semibold tabular-nums">{formatCents(i.total_cents)}</span>
                  <InvoiceStatusBadge status={i.status} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-2xl border border-dashed bg-card px-6 py-10 text-center text-muted-foreground">No invoices for this vehicle yet.</p>
      )}
    </section>
  );
}
