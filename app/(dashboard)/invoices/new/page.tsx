import type { Metadata } from "next";
import { requireCapability } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { invoiceFormOptions } from "@/lib/services/invoices";
import { todayISO } from "@/lib/maintenance";
import { InvoiceForm } from "@/components/invoices/invoice-form";

export const metadata: Metadata = { title: "Add invoice" };

const UUID = /^[0-9a-f-]{36}$/;

export default async function NewInvoicePage({ searchParams }: { searchParams: Promise<{ vehicle?: string; repair?: string }> }) {
  const { membership } = await requireCapability("invoices.write");
  const supabase = await createClient();
  const options = await invoiceFormOptions(supabase, membership.organizationId);
  const sp = await searchParams;
  const repair = sp.repair && UUID.test(sp.repair) ? options.repairs.find((r) => r.id === sp.repair) : undefined;
  const vehicle = repair?.vehicleId ?? (sp.vehicle && UUID.test(sp.vehicle) ? sp.vehicle : "");
  const back = repair ? `/repairs/${repair.id}` : vehicle ? `/fleet/${vehicle}` : "/invoices";
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-3xl font-extrabold">Add invoice</h1>
      <p className="mt-1 mb-8 text-muted-foreground">Upload the original, enter the amounts, and link it to the truck or repair it was for.</p>
      <div className="rounded-2xl border bg-card p-5 sm:p-8">
        <InvoiceForm
          {...options}
          defaults={{ invoiceDate: todayISO(), vehicleId: vehicle, repairId: repair?.id ?? "", category: "repair" }}
          cancelHref={back}
        />
      </div>
    </div>
  );
}
