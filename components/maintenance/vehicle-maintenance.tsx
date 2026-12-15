import { createClient } from "@/lib/supabase/server";
import { describeDue, DUE_LABELS, DUE_TONE, dueState, MAINTENANCE_LABELS, scheduleName, todayISO } from "@/lib/maintenance";
import { formatCents } from "@/lib/money";
import { archiveSchedule, createSchedule, recordMaintenance } from "@/app/(dashboard)/maintenance/actions";
import { cn } from "@/lib/utils";
import { RecordForm, ScheduleForm } from "./maintenance-forms";

const date = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

/** Maintenance tab of a vehicle profile: schedules with due status, forms, and service history. */
export async function VehicleMaintenance({ vehicleId, organizationId, odometer, canWrite }: { vehicleId: string; organizationId: string; odometer: number; canWrite: boolean }) {
  const supabase = await createClient();
  const today = todayISO();
  const [{ data: schedules }, { data: records }, { data: vendors }] = await Promise.all([
    supabase.from("maintenance_schedules").select("*").eq("vehicle_id", vehicleId).is("archived_at", null).order("created_at"),
    supabase.from("maintenance_records").select("id, category, custom_label, performed_on, odometer_miles, cost_cents, notes, vendors(name)").eq("vehicle_id", vehicleId).order("performed_on", { ascending: false }).limit(50),
    canWrite ? supabase.from("vendors").select("id, name").eq("organization_id", organizationId).is("archived_at", null).order("name") : Promise.resolve({ data: [] as { id: string; name: string }[] }),
  ]);
  const rows = (schedules ?? []).map((s) => ({ s, due: dueState(s, odometer, today) }));
  const order = { overdue: 0, due_soon: 1, ok: 2 } as const;
  rows.sort((a, b) => order[a.due.state] - order[b.due.state]);

  return (
    <section aria-label="Maintenance" className="grid gap-6">
      <div className="rounded-2xl border bg-card">
        <h2 className="border-b px-6 py-4 text-lg font-bold">Schedules</h2>
        {rows.length ? (
          <ul className="divide-y">
            {rows.map(({ s, due }) => (
              <li key={s.id} className="grid gap-3 px-6 py-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold">{scheduleName(s)}</p>
                    <p className="text-sm text-muted-foreground">
                      Every {[s.interval_miles ? `${s.interval_miles.toLocaleString("en-US")} mi` : null, s.interval_days ? `${s.interval_days} days` : null].filter(Boolean).join(" or ")}
                      {" · next "}
                      {[s.next_due_miles !== null ? `${s.next_due_miles.toLocaleString("en-US")} mi` : null, s.next_due_on ? date(s.next_due_on) : null].filter(Boolean).join(" / ")}
                    </p>
                  </div>
                  <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap", DUE_TONE[due.state])}>
                    {DUE_LABELS[due.state]} · {describeDue(due)}
                  </span>
                </div>
                {canWrite ? (
                  <div className="flex flex-wrap items-start gap-4">
                    <details className="min-w-0 flex-1">
                      <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm font-medium text-primary">Record service</summary>
                      <div className="mt-2 rounded-xl border bg-muted/40 p-4">
                        <RecordForm action={recordMaintenance.bind(null, vehicleId, s.id)} odometer={odometer} today={today} vendors={vendors ?? []} idPrefix={`r-${s.id.slice(0, 8)}-`} />
                      </div>
                    </details>
                    <form action={archiveSchedule.bind(null, vehicleId, s.id)}>
                      <button className="min-h-11 rounded-lg px-2 text-sm text-muted-foreground hover:text-destructive">Remove schedule</button>
                    </form>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-6 py-8 text-center text-muted-foreground">No maintenance schedules for this vehicle yet.</p>
        )}
      </div>

      {canWrite ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border bg-card p-6">
            <h2 className="mb-4 text-lg font-bold">Add a schedule</h2>
            <ScheduleForm action={createSchedule.bind(null, vehicleId)} odometer={odometer} today={today} />
          </div>
          <div className="rounded-2xl border bg-card p-6">
            <h2 className="mb-1 text-lg font-bold">Record a one-off service</h2>
            <p className="mb-4 text-sm text-muted-foreground">For work that isn&apos;t on a schedule.</p>
            <RecordForm action={recordMaintenance.bind(null, vehicleId, null)} odometer={odometer} today={today} vendors={vendors ?? []} withCategory idPrefix="oneoff-" />
          </div>
        </div>
      ) : null}

      <div className="rounded-2xl border bg-card">
        <h2 className="border-b px-6 py-4 text-lg font-bold">Service history</h2>
        {records?.length ? (
          <ul className="divide-y">
            {records.map((r) => (
              <li key={r.id} className="flex flex-wrap items-baseline justify-between gap-2 px-6 py-3">
                <span>
                  <span className="font-medium">{r.category === "custom" ? r.custom_label : MAINTENANCE_LABELS[r.category]}</span>
                  <span className="text-sm text-muted-foreground">
                    {r.odometer_miles !== null ? ` · ${r.odometer_miles.toLocaleString("en-US")} mi` : ""}
                    {r.vendors?.name ? ` · ${r.vendors.name}` : ""}
                    {r.notes ? ` · ${r.notes}` : ""}
                  </span>
                </span>
                <span className="text-sm text-muted-foreground">
                  {date(r.performed_on)}
                  {r.cost_cents !== null ? ` · ${formatCents(r.cost_cents)}` : ""}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-6 py-8 text-center text-muted-foreground">No service recorded yet.</p>
        )}
      </div>
    </section>
  );
}
