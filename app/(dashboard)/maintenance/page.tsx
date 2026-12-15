import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock } from "lucide-react";
import { requireCapability } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { describeDue, DUE_LABELS, DUE_TONE, dueState, MAINTENANCE_LABELS, scheduleName, todayISO, type DueState } from "@/lib/maintenance";
import { formatCents } from "@/lib/money";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Maintenance" };

const date = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });

export default async function MaintenancePage() {
  const { membership } = await requireCapability("maintenance.read");
  const supabase = await createClient();
  const today = todayISO();
  const [{ data: schedules }, { data: records }] = await Promise.all([
    supabase
      .from("maintenance_schedules")
      .select("id, category, custom_label, next_due_miles, next_due_on, vehicle_id, vehicles!inner(unit_number, odometer_miles, archived_at)")
      .eq("organization_id", membership.organizationId)
      .is("archived_at", null)
      .is("vehicles.archived_at", null),
    supabase
      .from("maintenance_records")
      .select("id, category, custom_label, performed_on, cost_cents, vehicle_id, vehicles(unit_number)")
      .eq("organization_id", membership.organizationId)
      .order("performed_on", { ascending: false })
      .limit(10),
  ]);
  const items = (schedules ?? []).map((s) => ({ s, due: dueState(s, s.vehicles.odometer_miles, today) }));
  const group = (state: DueState) => items.filter((i) => i.due.state === state);
  const sections: { state: DueState; title: string; empty: string }[] = [
    { state: "overdue", title: "Overdue", empty: "Nothing overdue." },
    { state: "due_soon", title: "Due soon", empty: "Nothing due in the next 1,000 miles or 14 days." },
    { state: "ok", title: "On track", empty: "No other schedules." },
  ];

  return (
    <div className="mx-auto grid max-w-5xl gap-6">
      <div>
        <h1 className="text-3xl font-extrabold">Maintenance</h1>
        <p className="mt-1 text-muted-foreground">Schedules across your fleet, by mileage or date, whichever comes first. Add schedules from each vehicle&apos;s Maintenance tab.</p>
      </div>

      {items.length === 0 ? (
        <div className="grid place-items-center rounded-2xl border border-dashed bg-card px-6 py-16 text-center">
          <div className="grid size-14 place-items-center rounded-2xl bg-primary/12 text-primary">
            <CalendarClock className="size-7" aria-hidden />
          </div>
          <h2 className="mt-5 text-xl font-bold">No schedules yet</h2>
          <p className="mt-2 max-w-md text-muted-foreground">Open a vehicle and add oil changes, inspections or tire rotations in its Maintenance tab.</p>
          <Link href="/fleet" className="mt-4 inline-flex min-h-11 items-center font-medium text-primary hover:underline">
            Go to Fleet
          </Link>
        </div>
      ) : (
        sections.map(({ state, title, empty }) => {
          const list = group(state);
          return (
            <section key={state} aria-labelledby={`due-${state}`} className="rounded-2xl border bg-card">
              <h2 id={`due-${state}`} className="flex items-center gap-2 border-b px-6 py-4 text-lg font-bold">
                {title} <span className={cn("rounded-full px-2 text-xs tabular-nums", DUE_TONE[state])}>{list.length}</span>
              </h2>
              {list.length ? (
                <ul className="divide-y">
                  {list
                    .sort((a, b) => (a.due.milesLeft ?? 1e9) - (b.due.milesLeft ?? 1e9) || (a.due.daysLeft ?? 1e9) - (b.due.daysLeft ?? 1e9))
                    .map(({ s, due }) => (
                      <li key={s.id}>
                        <Link href={`/fleet/${s.vehicle_id}?tab=maintenance`} className="flex flex-wrap items-center justify-between gap-2 px-6 py-3 hover:bg-muted/40">
                          <span>
                            <span className="font-semibold">Unit {s.vehicles.unit_number}</span> · {scheduleName(s)}
                          </span>
                          <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", DUE_TONE[due.state])}>
                            {DUE_LABELS[due.state]} · {describeDue(due)}
                          </span>
                        </Link>
                      </li>
                    ))}
                </ul>
              ) : (
                <p className="px-6 py-4 text-sm text-muted-foreground">{empty}</p>
              )}
            </section>
          );
        })
      )}

      {records?.length ? (
        <section aria-labelledby="recent" className="rounded-2xl border bg-card">
          <h2 id="recent" className="border-b px-6 py-4 text-lg font-bold">
            Recently completed
          </h2>
          <ul className="divide-y">
            {records.map((r) => (
              <li key={r.id} className="flex flex-wrap justify-between gap-2 px-6 py-3 text-sm">
                <span>
                  <Link href={`/fleet/${r.vehicle_id}?tab=maintenance`} className="font-semibold text-primary hover:underline">
                    Unit {r.vehicles?.unit_number}
                  </Link>{" "}
                  · {r.category === "custom" ? r.custom_label : MAINTENANCE_LABELS[r.category]}
                </span>
                <span className="text-muted-foreground">
                  {date(r.performed_on)}
                  {r.cost_cents !== null ? ` · ${formatCents(r.cost_cents)}` : ""}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
