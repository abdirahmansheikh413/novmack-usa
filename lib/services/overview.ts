import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { describe } from "@/lib/activity";
import { dueState, todayISO, type Due, type MaintenanceCategory } from "@/lib/maintenance";
import { OPEN_STATUSES, type RepairStatus } from "@/lib/repairs";
import type { VehicleCategory, VehicleStatus } from "@/lib/fleet";
import type { InvoiceKind, InvoiceStatus } from "@/lib/invoices";

/**
 * Reads for the role home pages. Every query runs as the signed-in user, so row-level security
 * decides what comes back; callers only ask for what the role's page shows.
 */
type Supabase = Awaited<ReturnType<typeof createClient>>;

export type FleetVehicle = { id: string; unit_number: string; status: VehicleStatus; category: VehicleCategory; odometer_miles: number; assigned: boolean };

export async function loadFleet(supabase: Supabase, org: string): Promise<FleetVehicle[]> {
  const { data } = await supabase
    .from("vehicles")
    .select("id, unit_number, status, category, odometer_miles, driver_assignments(ends_at)")
    .eq("organization_id", org)
    .is("archived_at", null);
  return (data ?? []).map(({ driver_assignments, ...v }) => ({ ...v, assigned: (driver_assignments ?? []).some((a) => a.ends_at === null) }));
}

export type OpenRepair = {
  id: string;
  number: number;
  title: string;
  status: RepairStatus;
  priority: "low" | "normal" | "high" | "critical";
  created_at: string;
  vehicle_id: string;
  estimated_cost_cents: number | null;
  vendor: string | null;
};

const RANK = { critical: 0, high: 1, normal: 2, low: 3 } as const;

/** Open repairs, most urgent first, then newest. */
export async function loadOpenRepairs(supabase: Supabase, org: string): Promise<OpenRepair[]> {
  const { data } = await supabase
    .from("repair_requests")
    .select("id, number, title, status, priority, created_at, vehicle_id, estimated_cost_cents, vendors(name)")
    .eq("organization_id", org)
    .in("status", OPEN_STATUSES)
    .order("created_at", { ascending: false });
  return (data ?? [])
    .map(({ vendors, ...r }) => ({ ...r, vendor: vendors?.name ?? null }))
    .sort((a, b) => RANK[a.priority] - RANK[b.priority]);
}

export type DueItem = { id: string; vehicle_id: string; category: MaintenanceCategory; custom_label: string | null; due: Due };

/** Maintenance that is overdue or due soon (by miles or date), overdue first. */
export async function loadMaintenanceDue(supabase: Supabase, org: string, fleet: FleetVehicle[]): Promise<{ items: DueItem[]; scheduleCount: number }> {
  const { data } = await supabase
    .from("maintenance_schedules")
    .select("id, vehicle_id, category, custom_label, next_due_miles, next_due_on")
    .eq("organization_id", org)
    .is("archived_at", null);
  const odometer = new Map(fleet.map((v) => [v.id, v.odometer_miles]));
  const today = todayISO();
  const items = (data ?? [])
    .filter((s) => odometer.has(s.vehicle_id))
    .map((s) => ({ id: s.id, vehicle_id: s.vehicle_id, category: s.category, custom_label: s.custom_label, due: dueState(s, odometer.get(s.vehicle_id)!, today) }))
    .filter((x) => x.due.state !== "ok")
    .sort((a, b) => (a.due.state === b.due.state ? 0 : a.due.state === "overdue" ? -1 : 1));
  return { items, scheduleCount: data?.length ?? 0 };
}

export type FeedItem = { id: number; at: string; actor: string | null; text: string };

/** Recent changes in plain words, for roles that manage the team. */
export async function loadActivity(supabase: Supabase, org: string, fleet: FleetVehicle[], limit = 8): Promise<FeedItem[]> {
  const [{ data: activity }, { data: drivers }] = await Promise.all([
    supabase.from("audit_logs").select("id, action, entity, changes, at, actor_id").eq("organization_id", org).order("at", { ascending: false }).limit(limit + 6),
    supabase.from("drivers").select("id, full_name").eq("organization_id", org),
  ]);
  const unitById = new Map(fleet.map((v) => [v.id, v.unit_number]));
  const driverById = new Map((drivers ?? []).map((d) => [d.id, d.full_name]));
  const actorIds = [...new Set((activity ?? []).map((a) => a.actor_id).filter(Boolean))] as string[];
  const { data: actors } = actorIds.length ? await supabase.from("profiles").select("id, full_name").in("id", actorIds) : { data: [] };
  const name = new Map((actors ?? []).map((a) => [a.id, a.full_name ?? "Someone"]));
  return (activity ?? [])
    .map((a) => ({ id: a.id, at: a.at, actor: a.actor_id ? (name.get(a.actor_id) ?? "Someone") : null, text: describe(a, unitById, driverById) }))
    .filter((a): a is FeedItem => Boolean(a.text))
    .slice(0, limit);
}

export type MoneyRow = {
  id: string;
  kind: InvoiceKind;
  vendor: string;
  invoice_number: string | null;
  invoice_date: string;
  due_on: string | null;
  total_cents: number;
  status: InvoiceStatus;
  vehicle_id: string | null;
};

const MONEY_COLUMNS = "id, kind, vendor_name, vendors(name), invoice_number, invoice_date, due_on, total_cents, status, vehicle_id" as const;

type RawMoney = {
  id: string;
  kind: InvoiceKind;
  vendor_name: string;
  vendors: { name: string } | null;
  invoice_number: string | null;
  invoice_date: string;
  due_on: string | null;
  total_cents: number | null;
  status: InvoiceStatus;
  vehicle_id: string | null;
};

const toMoney = ({ vendors, vendor_name, total_cents, ...r }: RawMoney): MoneyRow => ({ ...r, vendor: vendors?.name ?? vendor_name ?? "", total_cents: total_cents ?? 0 });

/** Every unpaid invoice (not receipts or void ones): the accountant sorts these into overdue and due soon. */
export async function loadUnpaid(supabase: Supabase, org: string): Promise<MoneyRow[]> {
  const { data } = await supabase.from("invoices").select(MONEY_COLUMNS).eq("organization_id", org).eq("kind", "invoice").eq("status", "unpaid").order("due_on", { ascending: true, nullsFirst: false });
  return ((data ?? []) as RawMoney[]).map(toMoney);
}

/** Driver receipts (and any invoice) still flagged for review, oldest first. */
export async function loadToReview(supabase: Supabase, org: string): Promise<MoneyRow[]> {
  const { data } = await supabase
    .from("invoices")
    .select(MONEY_COLUMNS)
    .eq("organization_id", org)
    .eq("needs_review", true)
    .neq("status", "void")
    .order("invoice_date", { ascending: true });
  return ((data ?? []) as RawMoney[]).map(toMoney);
}
