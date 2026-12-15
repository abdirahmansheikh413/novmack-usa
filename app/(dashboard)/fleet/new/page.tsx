import type { Metadata } from "next";
import { requireCapability } from "@/lib/auth/guards";
import { VehicleForm } from "@/components/fleet/vehicle-form";
import { createVehicle } from "../actions";

export const metadata: Metadata = { title: "Add vehicle" };

export default async function NewVehiclePage() {
  await requireCapability("vehicles.write");
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-3xl font-extrabold">Add vehicle</h1>
      <p className="mt-1 mb-8 text-muted-foreground">You can add photos and registration documents after saving.</p>
      <div className="rounded-2xl border bg-card p-5 sm:p-8">
        <VehicleForm action={createVehicle} submitLabel="Save vehicle" cancelHref="/fleet" />
      </div>
    </div>
  );
}
