import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireMembership } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { ReportForm } from "@/components/repairs/report-form";

export const metadata: Metadata = { title: "Report a problem" };

export default async function ReportPage({ searchParams }: { searchParams: Promise<{ vehicle?: string }> }) {
  const { user, membership } = await requireMembership();
  if (membership.role !== "driver") redirect("/repairs/new");
  const supabase = await createClient();
  const { data: vehicles } = await supabase.from("vehicles").select("id, unit_number, make, model").is("archived_at", null).order("unit_number");
  const { vehicle } = await searchParams;
  return (
    <>
      <Link href="/driver" className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-muted-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Back
      </Link>
      <h1 className="-mt-3 text-2xl font-extrabold">Report a problem</h1>
      {vehicles?.length ? (
        <div className="rounded-2xl border bg-card p-5">
          <ReportForm
            vehicles={vehicles.map((v) => ({ id: v.id, label: `Unit ${v.unit_number} · ${v.make} ${v.model}` }))}
            defaultVehicleId={vehicle}
            doneHref="/driver/repairs/{id}"
            outboxUserId={user.id}
          />
        </div>
      ) : (
        <p className="rounded-2xl border border-dashed bg-card p-6 text-center text-muted-foreground">You need an assigned vehicle to report a problem. Ask your fleet manager.</p>
      )}
    </>
  );
}
