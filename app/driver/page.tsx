import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Construction, FileText, Truck } from "lucide-react";
import { requireMembership } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { CATEGORY_LABELS, DOCUMENT_KIND_LABELS, miles } from "@/lib/fleet";
import { Wordmark } from "@/components/brand/wordmark";
import { ThemeToggle } from "@/components/theme-toggle";
import { MileageForm } from "@/components/fleet/vehicle-controls";
import { StatusBadge } from "@/components/fleet/status-badge";
import { logMileage } from "@/app/(dashboard)/fleet/actions";

export const metadata: Metadata = { title: "My truck" };

export default async function DriverHome() {
  const { user, membership } = await requireMembership();
  if (membership.role !== "driver") redirect("/overview");

  const supabase = await createClient();
  // RLS returns only vehicles currently assigned to this driver, and only files shared with them.
  const [{ data: vehicles }, { data: docs }] = await Promise.all([
    supabase.from("vehicles").select("id, unit_number, make, model, year, category, status, license_plate, license_state, odometer_miles").is("archived_at", null).order("unit_number"),
    supabase.from("documents").select("id, vehicle_id, kind, file_name").eq("driver_visible", true).order("created_at", { ascending: false }),
  ]);

  return (
    <div className="min-h-dvh bg-muted">
      <header className="sticky top-0 z-10 flex items-center justify-between bg-navy-950 px-4 py-2 text-white">
        <Wordmark inverted href="/driver" />
        <div className="flex items-center gap-1">
          <ThemeToggle className="text-white hover:bg-white/10 hover:text-white" />
          <Link href="/settings" className="inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium text-white/80 hover:text-white">
            Profile
          </Link>
          <form action="/auth/signout" method="post">
            <button className="min-h-11 rounded-md px-3 text-sm font-medium text-white/80 hover:text-white">Sign out</button>
          </form>
        </div>
      </header>
      <main className="mx-auto grid max-w-md gap-5 px-4 py-6">
        <div>
          <p className="text-sm text-muted-foreground">{membership.organizationName}</p>
          <h1 className="text-2xl font-extrabold">Hi{user.fullName ? `, ${user.fullName.split(" ")[0]}` : ""}</h1>
        </div>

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
                <button
                  type="button"
                  disabled
                  className="flex min-h-14 items-center justify-center gap-2 rounded-xl border border-dashed text-muted-foreground"
                  aria-describedby={`soon-${v.id}`}
                >
                  <Construction className="size-5" aria-hidden /> Report a problem
                </button>
                <p id={`soon-${v.id}`} className="-mt-3 text-center text-sm text-muted-foreground">
                  Repair reports arrive in Milestone 3.
                </p>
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
          <section className="grid place-items-center rounded-2xl border border-dashed bg-card px-6 py-12 text-center">
            <Truck className="size-10 text-primary" aria-hidden />
            <h2 className="mt-4 text-xl font-bold">No vehicle assigned</h2>
            <p className="mt-2 text-muted-foreground">Your fleet manager will assign you a vehicle. It will show up here.</p>
          </section>
        )}
      </main>
    </div>
  );
}
