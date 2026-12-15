import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { requireCapability } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { VehicleForm } from "@/components/fleet/vehicle-form";
import { updateVehicle } from "../../actions";

export const metadata: Metadata = { title: "Edit vehicle" };

export default async function EditVehiclePage({ params }: { params: Promise<{ id: string }> }) {
  await requireCapability("vehicles.write");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const supabase = await createClient();
  const { data: v } = await supabase.from("vehicles").select("*").eq("id", id).maybeSingle();
  if (!v) notFound();
  if (v.archived_at) redirect(`/fleet/${id}`);
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-3xl font-extrabold">Edit unit {v.unit_number}</h1>
      <p className="mt-1 mb-8 text-muted-foreground">Changing the odometer here records a mileage entry.</p>
      <div className="rounded-2xl border bg-card p-5 sm:p-8">
        <VehicleForm
          action={updateVehicle.bind(null, id)}
          submitLabel="Save changes"
          cancelHref={`/fleet/${id}`}
          defaults={{
            unitNumber: v.unit_number,
            vin: v.vin ?? "",
            make: v.make,
            model: v.model,
            year: String(v.year),
            engineType: v.engine_type ?? "",
            licensePlate: v.license_plate ?? "",
            licenseState: v.license_state ?? "",
            odometerMiles: String(v.odometer_miles),
            category: v.category,
            status: v.status,
            notes: v.notes ?? "",
          }}
        />
      </div>
    </div>
  );
}
