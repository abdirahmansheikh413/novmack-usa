import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireMembership } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { todayISO } from "@/lib/maintenance";
import { ReceiptForm } from "@/components/receipts/receipt-form";

export const metadata: Metadata = { title: "Send a receipt" };

export default async function ReceiptPage({ searchParams }: { searchParams: Promise<{ vehicle?: string }> }) {
  const { user, membership } = await requireMembership();
  if (membership.role !== "driver") redirect("/invoices/new");
  const supabase = await createClient();
  // Row-level security: only vehicles assigned to this driver.
  const { data: vehicles } = await supabase.from("vehicles").select("id, unit_number, make, model").is("archived_at", null).order("unit_number");
  const { vehicle } = await searchParams;
  return (
    <>
      <Link href="/driver" className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-muted-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Back
      </Link>
      <div className="-mt-3">
        <h1 className="text-2xl font-extrabold">Send a receipt</h1>
        <p className="mt-1 text-muted-foreground">Fuel, parts or a roadside fix you paid for. The office checks it and adds it to the truck&apos;s costs.</p>
      </div>
      {vehicles?.length ? (
        <div className="rounded-2xl border bg-card p-5">
          <ReceiptForm vehicles={vehicles.map((v) => ({ id: v.id, label: `Unit ${v.unit_number} · ${v.make} ${v.model}` }))} defaultVehicleId={vehicle} today={todayISO()} outboxUserId={user.id} />
        </div>
      ) : (
        <p className="rounded-2xl border border-dashed bg-card p-6 text-center text-muted-foreground">You need an assigned vehicle to send receipts. Ask your fleet manager.</p>
      )}
    </>
  );
}
