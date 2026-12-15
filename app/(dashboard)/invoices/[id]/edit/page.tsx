import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { requireCapability } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { invoiceFormOptions } from "@/lib/services/invoices";
import { centsToInput } from "@/lib/money";
import { InvoiceForm } from "@/components/invoices/invoice-form";

export const metadata: Metadata = { title: "Edit invoice" };

export default async function EditInvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { membership } = await requireCapability("invoices.write");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const supabase = await createClient();
  const [{ data: inv }, { data: lines }, options] = await Promise.all([
    supabase.from("invoices").select("*").eq("id", id).eq("organization_id", membership.organizationId).maybeSingle(),
    supabase.from("invoice_line_items").select("kind, description, quantity, unit_price_cents").eq("invoice_id", id).order("position"),
    invoiceFormOptions(supabase, membership.organizationId),
  ]);
  if (!inv) notFound();
  if (inv.status === "void") redirect(`/invoices/${id}`);
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-3xl font-extrabold">Edit invoice</h1>
      <p className="mt-1 mb-8 text-muted-foreground">
        {inv.vendor_name}
        {inv.invoice_number ? ` #${inv.invoice_number}` : ""}. Payment status is changed on the invoice page.
      </p>
      <div className="rounded-2xl border bg-card p-5 sm:p-8">
        <InvoiceForm
          {...options}
          invoiceId={inv.id}
          hasFile={Boolean(inv.document_id)}
          defaults={{
            vendorId: inv.vendor_id ?? "other",
            vendorName: inv.vendor_name,
            invoiceNumber: inv.invoice_number ?? "",
            category: inv.category,
            invoiceDate: inv.invoice_date,
            dueOn: inv.due_on ?? "",
            vehicleId: inv.vehicle_id ?? "",
            repairId: inv.repair_request_id ?? "",
            labor: centsToInput(inv.labor_cents),
            parts: centsToInput(inv.parts_cents),
            other: centsToInput(inv.other_cents),
            tax: centsToInput(inv.tax_cents),
            notes: inv.notes ?? "",
          }}
          defaultLines={(lines ?? []).map((l) => ({ kind: l.kind as "labor" | "parts" | "other", description: l.description, quantity: String(l.quantity), unitPrice: centsToInput(l.unit_price_cents) }))}
          cancelHref={`/invoices/${inv.id}`}
        />
      </div>
    </div>
  );
}
