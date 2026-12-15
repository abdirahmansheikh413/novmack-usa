import type { Metadata } from "next";
import Link from "next/link";
import { Plus, Users } from "lucide-react";
import { requireCapability } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Drivers" };

export default async function DriversPage({ searchParams }: { searchParams: Promise<{ archived?: string }> }) {
  const { membership } = await requireCapability("drivers.manage");
  const showArchived = (await searchParams).archived === "1";
  const supabase = await createClient();
  let query = supabase
    .from("drivers")
    .select("id, full_name, email, phone, status, user_id, license_expires_on, archived_at, driver_assignments(ends_at, vehicles(id, unit_number))")
    .eq("organization_id", membership.organizationId)
    .order("full_name");
  query = showArchived ? query.not("archived_at", "is", null) : query.is("archived_at", null);
  const { data: drivers, error } = await query;
  if (error) throw new Error("Couldn't load drivers");

  return (
    <div className="mx-auto grid max-w-5xl gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold">Drivers</h1>
          <p className="mt-1 text-muted-foreground">
            {drivers.length} {showArchived ? "archived" : "active"} {drivers.length === 1 ? "driver" : "drivers"} ·{" "}
            <Link href={showArchived ? "/drivers" : "/drivers?archived=1"} className="font-medium text-primary hover:underline">
              {showArchived ? "Show current drivers" : "Show archived"}
            </Link>
          </p>
        </div>
        <Link href="/drivers/new" className={buttonVariants({ size: "lg", className: "h-11" })}>
          <Plus aria-hidden /> Add driver
        </Link>
      </div>

      {drivers.length === 0 ? (
        <div className="grid place-items-center rounded-2xl border border-dashed bg-card px-6 py-16 text-center">
          <div className="grid size-14 place-items-center rounded-2xl bg-primary/12 text-primary">
            <Users className="size-7" aria-hidden />
          </div>
          <h2 className="mt-5 text-xl font-bold">{showArchived ? "No archived drivers" : "No drivers yet"}</h2>
          <p className="mt-2 max-w-md text-muted-foreground">Add your drivers, then invite them to the app so they can log mileage and, from Milestone 3, report problems.</p>
        </div>
      ) : (
        <ul className="grid gap-3">
          {drivers.map((d) => {
            const vehicles = d.driver_assignments.filter((a) => !a.ends_at && a.vehicles).map((a) => a.vehicles!);
            return (
              <li key={d.id}>
                <Link href={`/drivers/${d.id}`} className="flex flex-col gap-3 rounded-2xl border bg-card p-4 hover:border-primary/50 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                  <div className="min-w-0">
                    <p className="text-lg font-bold">{d.full_name}</p>
                    <p className="truncate text-sm text-muted-foreground">{[d.email, d.phone].filter(Boolean).join(" · ") || "No contact details"}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="text-muted-foreground">{vehicles.length ? vehicles.map((v) => `Unit ${v.unit_number}`).join(", ") : "No vehicle"}</span>
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-1 text-xs font-semibold",
                        d.user_id ? "bg-success/15 text-[oklch(0.42_0.12_155)] dark:text-success" : "bg-muted text-muted-foreground",
                      )}
                    >
                      {d.user_id ? "Using the app" : "Not invited"}
                    </span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
