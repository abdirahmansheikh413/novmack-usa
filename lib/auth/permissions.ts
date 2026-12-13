/**
 * Single source of truth for what each role may do. Server guards and navigation use this map;
 * the same rules are enforced again in SQL row-level security policies.
 */
export const ROLES = ["owner", "manager", "driver", "accountant"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  owner: "Fleet owner",
  manager: "Fleet manager",
  driver: "Driver",
  accountant: "Accountant",
};

export type Capability =
  | "org.manage"
  | "members.manage"
  | "vehicles.read"
  | "vehicles.write"
  | "drivers.manage"
  | "repairs.report"
  | "repairs.manage"
  | "maintenance.read"
  | "maintenance.write"
  | "invoices.read"
  | "invoices.write"
  | "expenses.read"
  | "documents.read"
  | "audit.read";

const MATRIX: Record<Role, readonly Capability[]> = {
  owner: ["org.manage", "members.manage", "vehicles.read", "vehicles.write", "drivers.manage", "repairs.report", "repairs.manage", "maintenance.read", "maintenance.write", "invoices.read", "invoices.write", "expenses.read", "documents.read", "audit.read"],
  manager: ["vehicles.read", "vehicles.write", "drivers.manage", "repairs.report", "repairs.manage", "maintenance.read", "maintenance.write", "invoices.read", "invoices.write", "expenses.read", "documents.read"],
  driver: ["vehicles.read", "repairs.report", "maintenance.read", "documents.read"],
  accountant: ["vehicles.read", "maintenance.read", "invoices.read", "invoices.write", "expenses.read", "documents.read"],
};

export function can(role: Role | null | undefined, capability: Capability): boolean {
  return role ? MATRIX[role].includes(capability) : false;
}

/** Where a role lands after signing in. Drivers use the mobile portal. */
export function homeFor(role: Role): string {
  return role === "driver" ? "/driver" : "/overview";
}
