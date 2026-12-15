import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { searchPattern, type InvoiceFilters } from "@/lib/invoice-filters";
import { repairNumber } from "@/lib/repairs";
import { normalizeRollup } from "@/lib/expenses";

type Supabase = Awaited<ReturnType<typeof createClient>>;

export const INVOICE_LIST_COLUMNS =
  "id, kind, category, vendor_name, invoice_number, invoice_date, due_on, status, paid_on, labor_cents, parts_cents, other_cents, tax_cents, total_cents, needs_review, document_id, notes, created_at, vehicle_id, repair_request_id, vehicles(unit_number), repair_requests(number, title)";

/** Invoices for the list page and the CSV export, with the same filters. Row-level security still applies. */
export function invoiceQuery(supabase: Supabase, org: string, f: InvoiceFilters, limit: number) {
  let q = supabase.from("invoices").select(INVOICE_LIST_COLUMNS, { count: "exact" }).eq("organization_id", org);
  if (f.status === "open") q = q.eq("status", "unpaid");
  else if (f.status) q = q.eq("status", f.status);
  if (f.category) q = q.eq("category", f.category);
  if (f.vehicle) q = q.eq("vehicle_id", f.vehicle);
  if (f.review) q = q.eq("needs_review", true);
  if (f.from) q = q.gte("invoice_date", f.from);
  if (f.to) q = q.lte("invoice_date", f.to);
  if (f.q) {
    const p = searchPattern(f.q);
    q = q.or(`vendor_name.ilike.${p},invoice_number.ilike.${p},notes.ilike.${p}`);
  }
  return q.order("invoice_date", { ascending: false }).order("created_at", { ascending: false }).limit(limit);
}

/** Choices for the invoice form: repair shops, vehicles and recent repairs. */
export async function invoiceFormOptions(supabase: Supabase, org: string) {
  const [{ data: vendors }, { data: vehicles }, { data: repairs }] = await Promise.all([
    supabase.from("vendors").select("id, name").eq("organization_id", org).is("archived_at", null).order("name"),
    supabase.from("vehicles").select("id, unit_number, make, model").eq("organization_id", org).is("archived_at", null).order("unit_number"),
    supabase
      .from("repair_requests")
      .select("id, number, title, vehicle_id")
      .eq("organization_id", org)
      .neq("status", "cancelled")
      .order("created_at", { ascending: false })
      .limit(300),
  ]);
  return {
    vendors: (vendors ?? []).map((v) => ({ id: v.id, label: v.name })),
    vehicles: (vehicles ?? []).map((v) => ({ id: v.id, label: `Unit ${v.unit_number} · ${v.make} ${v.model}` })),
    repairs: (repairs ?? []).map((r) => ({ id: r.id, vehicleId: r.vehicle_id, label: `${repairNumber(r.number)} · ${r.title}` })),
  };
}

/** The grouped expense rows for a period (and optionally one vehicle). Row-level security applies. */
export async function loadRollup(supabase: Supabase, org: string, from: string, to: string, vehicle?: string | null) {
  const { data, error } = await supabase.rpc("expense_rollup", { p_org: org, p_from: from, p_to: to, p_vehicle: vehicle ?? undefined });
  if (error) throw new Error("Couldn't load expenses");
  return normalizeRollup(data);
}
