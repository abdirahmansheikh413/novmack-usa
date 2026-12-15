import { CATEGORY_LABELS, STATUS_LABELS, miles, type VehicleStatus } from "@/lib/fleet";
import { DOCUMENT_KIND_LABELS, type DocumentKind } from "@/lib/fleet";
import { MAINTENANCE_LABELS } from "@/lib/maintenance";
import { formatCents } from "@/lib/money";

type Entry = { action: string; entity: string; changes: unknown };
type Changes = Record<string, unknown> & Record<string, { from?: unknown; to?: unknown } | unknown>;

/** Turns an audit-log row into a short sentence, or null if it isn't worth showing. */
export function describe(e: Entry, unitById: Map<string, string>, driverById: Map<string, string>): string | null {
  const c = (e.changes ?? {}) as Changes;
  const to = (k: string) => (c[k] as { to?: unknown } | undefined)?.to;
  const unit = (id: unknown) => (typeof id === "string" && unitById.get(id) ? `Unit ${unitById.get(id)}` : "a vehicle");
  switch (`${e.entity}:${e.action}`) {
    case "vehicles:insert":
      return `Added Unit ${c.unit_number} (${CATEGORY_LABELS[c.category as keyof typeof CATEGORY_LABELS] ?? "vehicle"})`;
    case "vehicles:update": {
      // Odometer changes are already shown as the mileage entry that caused them.
      if (Object.keys(c).every((k) => k === "odometer_miles")) return null;
      const name = `Unit ${(to("unit_number") as string) ?? unitById.get(String(c.id ?? "")) ?? ""}`.trim();
      const status = to("status") as VehicleStatus | undefined;
      if (status === "archived") return `Archived a vehicle`;
      if (status) return `Changed a vehicle's status to ${STATUS_LABELS[status]}`;
      return name === "Unit" ? "Updated a vehicle" : `Updated ${name}`;
    }
    case "drivers:insert":
      return `Added driver ${c.full_name}`;
    case "driver_assignments:insert":
      return `Assigned ${driverById.get(String(c.driver_id)) ?? "a driver"} to ${unit(c.vehicle_id)}`;
    case "mileage_logs:insert":
      return `Logged ${miles(Number(c.odometer_miles))} on ${unit(c.vehicle_id)}`;
    case "documents:insert":
      // Invoice and receipt files are described by the invoice row itself.
      if (c.kind === "invoice_original" || c.kind === "receipt") return null;
      if (c.repair_request_id) return `Added a photo to a repair on ${unit(c.vehicle_id)}`;
      return `Uploaded ${DOCUMENT_KIND_LABELS[c.kind as DocumentKind]?.toLowerCase() ?? "a file"} for ${unit(c.vehicle_id)}`;
    case "repair_requests:insert":
      return `Reported a problem on ${unit(c.vehicle_id)}: ${c.title}`;
    case "repair_requests:update": {
      const status = to("status") as string | undefined;
      if (!status) return null; // vendor/cost edits are on the repair's own timeline
      const label = { under_review: "started review of", awaiting_approval: "requested approval for", approved: "approved", in_progress: "started", completed: "completed", cancelled: "cancelled" }[status];
      return label ? `${label.charAt(0).toUpperCase()}${label.slice(1)} a repair` : null;
    }
    case "maintenance_records:insert":
      return `Recorded ${c.category === "custom" ? c.custom_label : (MAINTENANCE_LABELS[c.category as keyof typeof MAINTENANCE_LABELS] ?? "service").toLowerCase()} on ${unit(c.vehicle_id)}`;
    case "maintenance_schedules:insert":
      return `Added a maintenance schedule for ${unit(c.vehicle_id)}`;
    case "invoices:insert":
      return c.kind === "receipt"
        ? `Sent a receipt from ${c.vendor_name} (${formatCents(Number(c.total_cents))})`
        : `Added an invoice from ${c.vendor_name} (${formatCents(Number(c.total_cents))})`;
    case "invoices:update": {
      const status = to("status");
      if (status === "paid") return "Marked an invoice as paid";
      if (status === "void") return "Voided an invoice";
      if (to("needs_review") === false) return "Reviewed a driver receipt";
      return null;
    }
    case "vendors:insert":
      return `Added repair shop ${c.name}`;
    case "organization_memberships:insert":
      return "A new member joined";
    case "organization_invitations:insert":
      return `Invited ${c.email}`;
    default:
      return null;
  }
}
