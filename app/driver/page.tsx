import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FileText, Receipt, Truck, Wrench } from "lucide-react";
import { requireMembership } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { CATEGORY_LABELS, DOCUMENT_KIND_LABELS, miles } from "@/lib/fleet";
import { DRIVER_STATUS_COPY, repairNumber } from "@/lib/repairs";
import { dueState, describeDue, DUE_LABELS, DUE_TONE, scheduleName, todayISO, type MaintenanceCategory } from "@/lib/maintenance";
import { RepairStatusBadge } from "@/components/repairs/repair-status-badge";
import { cn } from "@/lib/utils";
import { CATEGORY_LABELS as EXPENSE_LABELS, shortDate } from "@/lib/invoices";
import { formatCents } from "@/lib/money";
import { MileageForm } from "@/components/fleet/vehicle-controls";
import { StatusBadge } from "@/components/fleet/status-badge";
import { logMileage } from "@/app/(dashboard)/fleet/actions";
import { OutboxList } from "@/components/pwa/outbox";
import { InstallPrompt } from "@/components/pwa/install-prompt";

export const metadata: Metadata = { title: "My truck" };

export default async function DriverHome({ searchParams }: { searchParams: Promise<{ receipt?: string }> }) {
  const { user, membership } = await requireMembership();
  if (membership.role !== "driver") redirect("/overview");

  const supabase = await createClient();
  // RLS returns only vehicles currently assigned to this driver, and only files shared with them.
  const today = todayISO();
  const [{ data: vehicles }, { data: docs }, { data: repairs }, { data: schedules }, { data: receipts }] = await Promise.all([
    supabase.from("vehicles").select("id, unit_number, make, model, year, category, status, license_plate, license_state, odometer_miles").is("archived_at", null).order("unit_number"),
    supabase.from("documents").select("id, vehicle_id, kind, file_name").eq("driver_visible", true).order("created_at", { ascending: false }),
    supabase.rpc("my_repair_requests"),
    supabase.from("maintenance_schedules").select("id, vehicle_id, category, custom_label, next_due_miles, next_due_on").is("archived_at", null),
    supabase.rpc("my_receipts"),
  ]);
  const { receipt } = await searchParams;

  return (
    <>
        <div>
          <p className="text-sm text-muted-foreground">{membership.organizationName}</p>
          <h1 className="text-2xl font-extrabold">Hi{user.fullName ? `, ${user.fullName.split(" ")[0]}` : ""}</h1>
        </div>
        {receipt === "sent" || receipt === "duplicate" ? (
          <p role="status" className="rounded-xl bg-success/12 px-4 py-3 font-medium text-[oklch(0.42_0.12_155)] dark:text-success">
            {receipt === "sent" ? "Receipt sent. The office will check it." : "That receipt photo was already sent, so it wasn't sent again."}
          </p>
        ) : null}
        <OutboxList userId={user.id} />
        <InstallPrompt />

        {vehicles?.length ? (
          vehicles.map((v) => {
            const files = (docs ?? []).filter((d) => d.vehicle_id === v.id);
            return (
              <section key={v.id} aria-labelledby={`v-${v.id}`} className="grid gap-5 rounded-2xl border bg-card p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 id={`v-${v.id}`} className="text-xl font-bold">
                      Unit {v.unit_number}
                    </h2>
                    <p className="text-muted-foreground">
                      {v.year} {v.make} {v.model}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {CATEGORY_LABELS[v.category]}
                      {v.license_plate ? ` · ${v.license_plate} ${v.license_state ?? ""}` : ""}
                    </p>
                  </div>
                  <StatusBadge status={v.status} />
                </div>
                <div className="rounded-xl bg-muted p-4">
                  <p className="text-sm text-muted-foreground">Odometer</p>
                  <p className="text-2xl font-extrabold tabular-nums">{miles(v.odometer_miles)}</p>
                </div>
                <div>
                  <h3 className="mb-3 font-bold">Log mileage</h3>
                  <MileageForm action={logMileage.bind(null, v.id)} current={v.odometer_miles} />
                </div>
                <Link
                  href={`/driver/report?vehicle=${v.id}`}
                  className="flex min-h-14 items-center justify-center gap-2 rounded-xl bg-primary text-lg font-semibold text-primary-foreground hover:bg-primary/90"
                >
                  <Wrench className="size-5" aria-hidden /> Report a problem
                </Link>
                <Link
                  href={`/driver/receipt?vehicle=${v.id}`}
                  className="-mt-2 flex min-h-12 items-center justify-center gap-2 rounded-xl border bg-background text-base font-semibold hover:bg-muted"
                >
                  <Receipt className="size-5" aria-hidden /> Send a receipt
                </Link>
                <DueList vehicleId={v.id} odometer={v.odometer_miles} schedules={schedules ?? []} today={today} />
                {files.length ? (
                  <div>
                    <h3 className="mb-2 font-bold">Documents</h3>
                    <ul className="divide-y rounded-xl border">
                      {files.map((d) => (
                        <li key={d.id}>
                          <a href={`/api/documents/${d.id}`} target="_blank" rel="noopener" className="flex min-h-12 items-center gap-3 px-3 text-primary">
                            <FileText className="size-5 shrink-0" aria-hidden />
                            <span className="truncate font-medium">{DOCUMENT_KIND_LABELS[d.kind]}: {d.file_name}</span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </section>
            );
          })
        ) : (
          <section className="grid place-items-center rounded-2xl border border-dashed bg-card px-6 py-12 text-center" data-empty>
            <Truck className="size-10 text-primary" aria-hidden />
            <h2 className="mt-4 text-xl font-bold">No vehicle assigned</h2>
            <p className="mt-2 text-muted-foreground">Your fleet manager will assign you a vehicle. It will show up here.</p>
          </section>
        )}

        <section aria-labelledby="reports" className="grid gap-3">
          <h2 id="reports" className="text-lg font-bold">
            My reports
          </h2>
          {repairs?.length ? (
            <ul className="grid gap-2">
              {repairs.slice(0, 10).map((r) => (
                <li key={r.id}>
                  <Link href={`/driver/repairs/${r.id}`} className="flex items-center justify-between gap-3 rounded-xl border bg-card p-4 hover:border-primary/50">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{r.title}</span>
                      <span className="block text-sm text-muted-foreground">
                        {repairNumber(r.number)} · Unit {r.unit_number} · {DRIVER_STATUS_COPY[r.status]}
                      </span>
                    </span>
                    <RepairStatusBadge status={r.status} />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Problems you report will show here with their progress.</p>
          )}
        </section>

        <section aria-labelledby="receipts" className="grid gap-3">
          <h2 id="receipts" className="text-lg font-bold">
            My receipts
          </h2>
          {receipts?.length ? (
            <ul className="grid gap-2">
              {receipts.slice(0, 10).map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 rounded-xl border bg-card p-4">
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{r.vendor_name}</span>
                    <span className="block text-sm text-muted-foreground">
                      {shortDate(r.invoice_date)} · {EXPENSE_LABELS[r.category]}
                      {r.unit_number ? ` · Unit ${r.unit_number}` : ""}
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="block font-bold tabular-nums">{formatCents(r.total_cents)}</span>
                    <span className="block text-xs text-muted-foreground">{r.status === "void" ? "Not accepted" : r.needs_review ? "Waiting for office" : "Checked"}</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Receipts you send will show here.</p>
          )}
        </section>
    </>
  );
}

function DueList({
  vehicleId,
  odometer,
  schedules,
  today,
}: {
  vehicleId: string;
  odometer: number;
  schedules: { id: string; vehicle_id: string; category: MaintenanceCategory; custom_label: string | null; next_due_miles: number | null; next_due_on: string | null }[];
  today: string;
}) {
  const items = schedules
    .filter((s) => s.vehicle_id === vehicleId)
    .map((s) => ({ s, due: dueState(s, odometer, today) }))
    .filter((x) => x.due.state !== "ok");
  if (!items.length) return null;
  return (
    <div>
      <h3 className="mb-2 font-bold">Maintenance due</h3>
      <ul className="grid gap-2">
        {items.map(({ s, due }) => (
          <li key={s.id} className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2">
            <span>
              <span className="block font-medium">{scheduleName(s)}</span>
              <span className="block text-sm text-muted-foreground">{describeDue(due)}</span>
            </span>
            <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", DUE_TONE[due.state])}>{DUE_LABELS[due.state]}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
