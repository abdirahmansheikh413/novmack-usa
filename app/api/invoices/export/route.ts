import { NextResponse, type NextRequest } from "next/server";
import { routeMembership } from "@/lib/auth/route-guard";
import { createClient } from "@/lib/supabase/server";
import { invoiceQuery } from "@/lib/services/invoices";
import { parseInvoiceFilters } from "@/lib/invoice-filters";
import { CATEGORY_LABELS, STATUS_LABELS } from "@/lib/invoices";
import { csvMoney, csvResponse, toCsv } from "@/lib/csv";
import { repairNumber } from "@/lib/repairs";
import { todayISO } from "@/lib/maintenance";

/** The invoice list as CSV, with the same filters as the page. Up to 10,000 rows. */
export async function GET(req: NextRequest) {
  const membership = await routeMembership("invoices.read");
  if (!membership) return new NextResponse("Not found", { status: 404 });
  const f = parseInvoiceFilters(Object.fromEntries(req.nextUrl.searchParams));
  const supabase = await createClient();
  const { data, error } = await invoiceQuery(supabase, membership.organizationId, f, 10_000);
  if (error) return new NextResponse("Export failed", { status: 500 });
  const csv = toCsv(
    ["Date", "Type", "Vendor", "Invoice number", "Category", "Vehicle", "Repair", "Labor", "Parts", "Other", "Tax", "Total", "Status", "Due", "Paid on", "Needs review", "Notes", "Invoice ID"],
    data.map((i) => [
      i.invoice_date,
      i.kind === "receipt" ? "Receipt" : "Invoice",
      i.vendor_name,
      i.invoice_number,
      CATEGORY_LABELS[i.category],
      i.vehicles?.unit_number ?? "",
      i.repair_requests ? repairNumber(i.repair_requests.number) : "",
      csvMoney(i.labor_cents),
      csvMoney(i.parts_cents),
      csvMoney(i.other_cents),
      csvMoney(i.tax_cents),
      csvMoney(i.total_cents),
      STATUS_LABELS[i.status],
      i.due_on,
      i.paid_on,
      i.needs_review ? "Yes" : "No",
      i.notes,
      i.id,
    ]),
  );
  return csvResponse(`abdirahman-invoices-${todayISO()}.csv`, csv);
}
