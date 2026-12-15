import type { Metadata } from "next";
import { requireCapability } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { ReportForm } from "@/components/repairs/report-form";

export const metadata: Metadata = { title: "Report a problem" };

export default async function NewRepairPage({ searchParams }: { searchParams: Promise<{ vehicle?: string }> }) {
  const { membership } = await requireCapability("repairs.manage");
  const supabase = await createClient();
  const { data: vehicles } = await supabase
    .from("vehicles")
    .select("id, unit_number, make, model")
    .eq("organization_id", membership.organizationId)
    .is("archived_at", null)
    .order("unit_number");
  const { vehicle } = await searchParams;
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-3xl font-extrabold">Report a problem</h1>
      <p className="mt-1 mb-8 text-muted-foreground">Drivers report from their phones. Use this when a problem reaches you another way.</p>
      <div className="rounded-2xl border bg-card p-5 sm:p-8">
        {vehicles?.length ? (
          <ReportForm
            vehicles={vehicles.map((v) => ({ id: v.id, label: `Unit ${v.unit_number} · ${v.make} ${v.model}` }))}
            defaultVehicleId={vehicle}
            doneHref="/repairs/{id}"
          />
        ) : (
          <p className="text-muted-foreground">Add a vehicle first.</p>
        )}
      </div>
    </div>
  );
}
