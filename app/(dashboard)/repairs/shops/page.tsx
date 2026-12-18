import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Store } from "lucide-react";
import { requireCapability } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { formatCents } from "@/lib/money";
import { VendorForm } from "@/components/vendors/vendor-form";
import { createVendor } from "./actions";

export const metadata: Metadata = { title: "Repair shops" };

export default async function ShopsPage() {
  const { membership } = await requireCapability("repairs.manage");
  const supabase = await createClient();
  const [{ data: shops }, { data: repairs }] = await Promise.all([
    supabase.from("vendors").select("id, name, phone, email, address").eq("organization_id", membership.organizationId).is("archived_at", null).order("name"),
    supabase.from("repair_requests").select("vendor_id, actual_cost_cents, status").eq("organization_id", membership.organizationId).not("vendor_id", "is", null),
  ]);
  const stats = (id: string) => {
    const mine = (repairs ?? []).filter((r) => r.vendor_id === id);
    return { jobs: mine.length, spent: mine.filter((r) => r.status === "completed").reduce((t, r) => t + (r.actual_cost_cents ?? 0), 0) };
  };

  return (
    <div className="mx-auto grid max-w-4xl gap-6">
      <div>
        <Link href="/repairs" className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden /> Repairs
        </Link>
        <h1 className="text-3xl font-extrabold">Repair shops</h1>
        <p className="mt-1 text-muted-foreground">The shops you send trucks to. Abdirahman doesn&apos;t list or recommend shops; these are yours.</p>
      </div>
      <section aria-labelledby="add" className="rounded-2xl border bg-card p-6">
        <h2 id="add" className="mb-4 text-lg font-bold">
          Add a shop
        </h2>
        <VendorForm action={createVendor} submitLabel="Add shop" />
      </section>
      {shops?.length ? (
        <ul className="divide-y rounded-2xl border bg-card" aria-label="Repair shops">
          {shops.map((s) => {
            const st = stats(s.id);
            return (
              <li key={s.id} className="flex flex-col gap-1 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <Link href={`/repairs/shops/${s.id}`} className="font-bold text-primary hover:underline">
                    {s.name}
                  </Link>
                  <p className="truncate text-sm text-muted-foreground">{[s.phone, s.email, s.address].filter(Boolean).join(" · ") || "No contact details"}</p>
                </div>
                <p className="text-sm text-muted-foreground">
                  {st.jobs} {st.jobs === 1 ? "repair" : "repairs"}
                  {st.spent ? ` · ${formatCents(st.spent)} completed` : ""}
                </p>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="grid place-items-center rounded-2xl border border-dashed bg-card px-6 py-12 text-center">
          <Store className="size-8 text-primary" aria-hidden />
          <p className="mt-3 text-muted-foreground">No shops yet.</p>
        </div>
      )}
    </div>
  );
}
