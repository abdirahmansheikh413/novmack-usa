import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireCapability } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { VendorForm } from "@/components/vendors/vendor-form";
import { archiveVendor, updateVendor } from "../actions";

export const metadata: Metadata = { title: "Repair shop" };

export default async function ShopPage({ params }: { params: Promise<{ id: string }> }) {
  await requireCapability("repairs.manage");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const supabase = await createClient();
  const { data: s } = await supabase.from("vendors").select("*").eq("id", id).is("archived_at", null).maybeSingle();
  if (!s) notFound();
  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <div>
        <Link href="/repairs/shops" className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden /> Repair shops
        </Link>
        <h1 className="text-3xl font-extrabold">{s.name}</h1>
      </div>
      <div className="rounded-2xl border bg-card p-6">
        <VendorForm
          action={updateVendor.bind(null, id)}
          submitLabel="Save changes"
          defaults={{ name: s.name, phone: s.phone ?? "", email: s.email ?? "", address: s.address ?? "", notes: s.notes ?? "" }}
        />
      </div>
      <form action={archiveVendor.bind(null, id)}>
        <button className="min-h-11 rounded-lg px-3 text-sm font-medium text-destructive hover:bg-destructive/10">Remove this shop</button>
        <p className="mt-1 px-3 text-sm text-muted-foreground">Past repairs keep their record of this shop.</p>
      </form>
    </div>
  );
}
