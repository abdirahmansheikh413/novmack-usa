import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireCapability } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { DriverForm } from "@/components/drivers/driver-form";
import { DriverArchiveButton, InviteDriverButton } from "@/components/drivers/driver-controls";
import { inviteDriver, setDriverArchived, updateDriver } from "../actions";

export const metadata: Metadata = { title: "Driver" };

const date = (d: string) => new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

export default async function DriverPage({ params }: { params: Promise<{ id: string }> }) {
  await requireCapability("drivers.manage");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const supabase = await createClient();
  const { data: d } = await supabase.from("drivers").select("*").eq("id", id).maybeSingle();
  if (!d) notFound();
  const { data: history } = await supabase
    .from("driver_assignments")
    .select("id, starts_at, ends_at, vehicles(id, unit_number, make, model)")
    .eq("driver_id", id)
    .order("starts_at", { ascending: false });
  const archived = Boolean(d.archived_at);

  return (
    <div className="mx-auto grid max-w-4xl gap-6">
      <div>
        <Link href="/drivers" className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden /> Drivers
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold">{d.full_name}</h1>
            <p className="mt-1 text-muted-foreground">
              {archived ? "Archived" : d.user_id ? "Using the driver app" : "Not yet using the app"}
              {d.license_expires_on ? ` · CDL expires ${date(d.license_expires_on)}` : ""}
            </p>
          </div>
          <DriverArchiveButton archived={archived} onToggle={setDriverArchived.bind(null, id, !archived)} />
        </div>
      </div>

      {!archived && !d.user_id ? (
        <section aria-label="Invite" className="rounded-2xl border border-primary/30 bg-primary/5 p-5">
          <InviteDriverButton action={inviteDriver.bind(null, id)} />
        </section>
      ) : null}

      <section aria-labelledby="vehicles" className="rounded-2xl border bg-card">
        <h2 id="vehicles" className="border-b px-6 py-4 text-lg font-bold">
          Vehicles
        </h2>
        {history?.length ? (
          <ul className="divide-y">
            {history.map((a) => (
              <li key={a.id} className="flex flex-wrap justify-between gap-2 px-6 py-3">
                {a.vehicles ? (
                  <Link href={`/fleet/${a.vehicles.id}`} className="font-medium text-primary hover:underline">
                    Unit {a.vehicles.unit_number} · {a.vehicles.make} {a.vehicles.model}
                  </Link>
                ) : (
                  <span>Vehicle</span>
                )}
                <span className="text-sm text-muted-foreground">
                  {date(a.starts_at)} – {a.ends_at ? date(a.ends_at) : "present"}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-6 py-8 text-center text-muted-foreground">Not assigned to a vehicle. Assign one from the vehicle&apos;s Drivers tab.</p>
        )}
      </section>

      {!archived ? (
        <section aria-labelledby="details" className="rounded-2xl border bg-card p-5 sm:p-8">
          <h2 id="details" className="mb-5 text-lg font-bold">
            Details
          </h2>
          <DriverForm
            action={updateDriver.bind(null, id)}
            submitLabel="Save changes"
            defaults={{
              fullName: d.full_name,
              email: d.email ?? "",
              phone: d.phone ?? "",
              licenseNumber: d.license_number ?? "",
              licenseState: d.license_state ?? "",
              licenseExpiresOn: d.license_expires_on ?? "",
              notes: d.notes ?? "",
            }}
          />
        </section>
      ) : null}
    </div>
  );
}
