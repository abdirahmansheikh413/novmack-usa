import type { Metadata } from "next";
import Link from "next/link";
import { Plus, Search, Truck } from "lucide-react";
import { requireCapability } from "@/lib/auth/guards";
import { can } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { CATEGORY_LABELS, miles, STATUS_LABELS, type VehicleCategory, type VehicleStatus } from "@/lib/fleet";
import { CATEGORIES } from "@/lib/validation/fleet";
import { StatusBadge } from "@/components/fleet/status-badge";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Fleet" };

const ALL_STATUSES = ["active", "under_repair", "maintenance_due", "out_of_service", "archived"] as const;

type Search = { q?: string; status?: string; category?: string };

export default async function FleetPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { membership } = await requireCapability("vehicles.read");
  const sp = await searchParams;
  // Keep only characters that are safe inside a PostgREST `or` filter.
  const q = (sp.q ?? "").replace(/[^A-Za-z0-9 \-]/g, "").trim().slice(0, 40);
  const status = ALL_STATUSES.find((s) => s === sp.status) as VehicleStatus | undefined;
  const category = CATEGORIES.find((c) => c === sp.category) as VehicleCategory | undefined;

  const supabase = await createClient();
  let query = supabase
    .from("vehicles")
    .select("id, unit_number, make, model, year, vin, license_plate, license_state, category, status, odometer_miles, driver_assignments(ends_at, drivers(full_name))")
    .eq("organization_id", membership.organizationId)
    .order("unit_number");
  query = status ? query.eq("status", status) : query.is("archived_at", null);
  if (category) query = query.eq("category", category);
  if (q) {
    const like = `%${q}%`;
    query = query.or(`unit_number.ilike.${like},vin.ilike.${like},make.ilike.${like},model.ilike.${like},license_plate.ilike.${like}`);
  }
  const { data: vehicles, error } = await query;
  if (error) throw new Error("Couldn't load vehicles");

  const canWrite = can(membership.role, "vehicles.write");
  const filtered = Boolean(q || status || category);
  const currentDriver = (v: NonNullable<typeof vehicles>[number]) => v.driver_assignments.find((a) => !a.ends_at)?.drivers?.full_name;

  return (
    <div className="mx-auto grid max-w-6xl gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold">Fleet</h1>
          <p className="mt-1 text-muted-foreground">
            {vehicles.length} {vehicles.length === 1 ? "vehicle" : "vehicles"}
            {filtered ? " match your filters" : ""}
          </p>
        </div>
        {canWrite ? (
          <Link href="/fleet/new" className={buttonVariants({ size: "lg", className: "h-11" })}>
            <Plus aria-hidden /> Add vehicle
          </Link>
        ) : null}
      </div>

      <form role="search" className="grid gap-3 rounded-2xl border bg-card p-4 sm:grid-cols-[1fr_12rem_12rem_auto]">
        <div className="relative">
          <label htmlFor="q" className="sr-only">
            Search vehicles
          </label>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            id="q"
            name="q"
            defaultValue={q}
            placeholder="Unit, VIN, make, model or plate"
            className="h-11 w-full rounded-lg border border-input bg-background pr-3 pl-9 text-base dark:bg-input/30"
          />
        </div>
        <label className="sr-only" htmlFor="status">
          Status
        </label>
        <select id="status" name="status" defaultValue={status ?? ""} className="h-11 rounded-lg border border-input bg-background px-3 text-base dark:bg-input/30">
          <option value="">All active statuses</option>
          {ALL_STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor="category">
          Category
        </label>
        <select id="category" name="category" defaultValue={category ?? ""} className="h-11 rounded-lg border border-input bg-background px-3 text-base dark:bg-input/30">
          <option value="">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {CATEGORY_LABELS[c]}
            </option>
          ))}
        </select>
        <div className="flex gap-2">
          <button className={buttonVariants({ size: "lg", variant: "secondary", className: "h-11 flex-1" })}>Apply</button>
          {filtered ? (
            <Link href="/fleet" className={buttonVariants({ size: "lg", variant: "ghost", className: "h-11" })}>
              Clear
            </Link>
          ) : null}
        </div>
      </form>

      {vehicles.length === 0 ? (
        <div className="grid place-items-center rounded-2xl border border-dashed bg-card px-6 py-16 text-center">
          <div className="grid size-14 place-items-center rounded-2xl bg-primary/12 text-primary">
            <Truck className="size-7" aria-hidden />
          </div>
          <h2 className="mt-5 text-xl font-bold">{filtered ? "No vehicles match" : "No vehicles yet"}</h2>
          <p className="mt-2 max-w-md text-muted-foreground">
            {filtered ? "Try a different search or clear the filters." : canWrite ? "Add your first truck, trailer or van to start tracking it." : "Vehicles your company adds will appear here."}
          </p>
          {!filtered && canWrite ? (
            <Link href="/fleet/new" className={buttonVariants({ size: "lg", className: "mt-6 h-11" })}>
              <Plus aria-hidden /> Add vehicle
            </Link>
          ) : null}
        </div>
      ) : (
        <>
          {/* Phones: cards */}
          <ul className="grid gap-3 md:hidden">
            {vehicles.map((v) => (
              <li key={v.id}>
                <Link href={`/fleet/${v.id}`} className="block rounded-2xl border bg-card p-4 hover:border-primary/50">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-lg font-bold">Unit {v.unit_number}</p>
                      <p className="truncate text-muted-foreground">
                        {v.year} {v.make} {v.model}
                      </p>
                    </div>
                    <StatusBadge status={v.status} />
                  </div>
                  <p className="mt-3 text-sm text-muted-foreground">
                    {CATEGORY_LABELS[v.category]} · {miles(v.odometer_miles)}
                    {currentDriver(v) ? ` · ${currentDriver(v)}` : ""}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
          {/* Larger screens: table */}
          <div className="hidden overflow-hidden rounded-2xl border bg-card md:block">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Vehicles</caption>
              <thead className="border-b bg-muted/50 text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">Unit</th>
                  <th scope="col" className="px-4 py-3 font-medium">Vehicle</th>
                  <th scope="col" className="px-4 py-3 font-medium">Category</th>
                  <th scope="col" className="px-4 py-3 font-medium">Driver</th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">Odometer</th>
                  <th scope="col" className="px-4 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {vehicles.map((v) => (
                  <tr key={v.id} className="hover:bg-muted/40">
                    <td className="px-4 py-3 font-semibold">
                      <Link href={`/fleet/${v.id}`} className="text-primary hover:underline">
                        {v.unit_number}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      {v.year} {v.make} {v.model}
                      {v.license_plate ? <span className="block text-xs text-muted-foreground">{v.license_plate} {v.license_state}</span> : null}
                    </td>
                    <td className="px-4 py-3">{CATEGORY_LABELS[v.category]}</td>
                    <td className="px-4 py-3">{currentDriver(v) ?? <span className="text-muted-foreground">Unassigned</span>}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{miles(v.odometer_miles)}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={v.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
