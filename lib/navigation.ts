import { BarChart3, FileText, FolderOpen, LayoutDashboard, Receipt, Settings, Truck, Users, Wrench, CalendarClock, type LucideIcon } from "lucide-react";
import type { Capability } from "@/lib/auth/permissions";

export type NavItem = { href: string; label: string; icon: LucideIcon; capability?: Capability; milestone?: number };

/** Desktop sidebar. `milestone` marks sections not built yet; they show a clear placeholder. */
export const DASHBOARD_NAV: NavItem[] = [
  { href: "/overview", label: "Overview", icon: LayoutDashboard },
  { href: "/fleet", label: "Fleet", icon: Truck, capability: "vehicles.read", milestone: 2 },
  { href: "/drivers", label: "Drivers", icon: Users, capability: "drivers.manage", milestone: 2 },
  { href: "/repairs", label: "Repairs", icon: Wrench, capability: "repairs.manage", milestone: 3 },
  { href: "/maintenance", label: "Maintenance", icon: CalendarClock, capability: "maintenance.read", milestone: 3 },
  { href: "/invoices", label: "Invoice Cloud", icon: Receipt, capability: "invoices.read", milestone: 4 },
  { href: "/expenses", label: "Expenses", icon: BarChart3, capability: "expenses.read", milestone: 4 },
  { href: "/documents", label: "Documents", icon: FolderOpen, capability: "documents.read", milestone: 2 },
  { href: "/settings", label: "Settings", icon: Settings },
];

export const PLACEHOLDER_COPY: Record<string, { title: string; body: string; icon: LucideIcon }> = {
  fleet: { title: "Fleet", body: "Add, edit, search and archive vehicles, with a profile for each unit.", icon: Truck },
  drivers: { title: "Drivers", body: "Invite drivers, assign vehicles and keep assignment history.", icon: Users },
  repairs: { title: "Repairs", body: "Review driver reports, assign repair shops, approve and complete repairs.", icon: Wrench },
  maintenance: { title: "Maintenance", body: "Schedules by mileage or date, with overdue tracking.", icon: CalendarClock },
  invoices: { title: "Invoice Cloud", body: "Upload invoices and receipts, link them to vehicles and repairs, detect duplicates.", icon: FileText },
  expenses: { title: "Expenses", body: "Monthly and per-vehicle spend, labor vs parts, with CSV export.", icon: BarChart3 },
  documents: { title: "Documents", body: "Registration documents, photos and files stored privately.", icon: FolderOpen },
};
