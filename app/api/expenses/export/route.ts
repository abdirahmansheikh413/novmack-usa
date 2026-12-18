import { NextResponse, type NextRequest } from "next/server";
import { routeMembership } from "@/lib/auth/route-guard";
import { createClient } from "@/lib/supabase/server";
import { loadRollup } from "@/lib/services/invoices";
import { resolveRange } from "@/lib/expenses";
import { CATEGORY_LABELS, STATUS_LABELS } from "@/lib/invoices";
import { csvMoney, csvResponse, toCsv } from "@/lib/csv";
import { todayISO } from "@/lib/maintenance";

/** Expense totals by month, vehicle, category and status for the chosen period, as CSV. */
export async function GET(req: NextRequest) {
  const membership = await routeMembership("expenses.read");
  if (!membership) return new NextResponse("Not found", { status: 404 });
  const sp = Object.fromEntries(req.nextUrl.searchParams);
  const today = todayISO();
  const range = resolveRange(sp, today);
  const vehicle = /^[0-9a-f-]{36}$/.test(sp.vehicle ?? "") ? sp.vehicle : null;
  const supabase = await createClient();
  const [rows, { data: vehicles }] = await Promise.all([
    loadRollup(supabase, membership.organizationId, range.from, range.to, vehicle),
    supabase.from("vehicles").select("id, unit_number").eq("organization_id", membership.organizationId),
  ]);
  const unit = new Map((vehicles ?? []).map((v) => [v.id, v.unit_number]));
  const csv = toCsv(
    ["Month", "Vehicle", "Category", "Type", "Status", "Count", "Labor", "Parts", "Other", "Tax", "Total"],
    rows.map((r) => [
      r.month.slice(0, 7),
      r.vehicle_id ? (unit.get(r.vehicle_id) ?? "") : "Not linked",
      CATEGORY_LABELS[r.category],
      r.kind === "receipt" ? "Receipt" : "Invoice",
      STATUS_LABELS[r.status],
      r.invoices,
      csvMoney(r.labor_cents),
      csvMoney(r.parts_cents),
      csvMoney(r.other_cents),
      csvMoney(r.tax_cents),
      csvMoney(r.total_cents),
    ]),
  );
  return csvResponse(`abdirahman-expenses-${range.from}-to-${range.to}.csv`, csv);
}
