import type { Metadata } from "next";
import { BarChart3, Bell, ClipboardCheck, Copy, FileText, Gauge, Lock, Smartphone, Truck, Users, Wrench } from "lucide-react";
import { CtaBand, FeatureCard, PageHero, Section, SectionHeading } from "@/components/marketing/sections";

export const metadata: Metadata = { title: "Features", description: "Vehicle, driver, repair, maintenance, invoice and expense management for commercial fleets." };

const GROUPS = [
  {
    title: "Fleet and drivers",
    items: [
      { icon: Truck, title: "Vehicle records", body: "Unit number, VIN, make, model, year, engine, plate, mileage, category, status, photos and registration documents." },
      { icon: Users, title: "Driver management", body: "Invite drivers, assign them to vehicles and keep a full assignment history." },
      { icon: Gauge, title: "Mileage tracking", body: "Drivers and managers log odometer readings that drive maintenance schedules." },
    ],
  },
  {
    title: "Repairs and maintenance",
    items: [
      { icon: Wrench, title: "Repair workflow", body: "Reported, under review, awaiting approval, approved, in progress, completed — with an approval history and activity timeline." },
      { icon: ClipboardCheck, title: "Maintenance schedules", body: "Oil changes, tires, inspections, engine service and your own categories, by mileage or by date." },
      { icon: Bell, title: "Overdue alerts", body: "Upcoming and overdue maintenance shown on the dashboard so nothing slips." },
    ],
  },
  {
    title: "Invoices and expenses",
    items: [
      { icon: FileText, title: "Invoice Cloud", body: "Upload PDF invoices and receipt photos; record vendor, number, date, labor, parts, tax and total." },
      { icon: Copy, title: "Duplicate detection", body: "Flags the same file uploaded twice and invoices that match an existing vendor and number." },
      { icon: BarChart3, title: "Expense reporting", body: "Monthly spend, cost by vehicle, labor vs parts, paid vs outstanding — with CSV export." },
    ],
  },
  {
    title: "Access and security",
    items: [
      { icon: Lock, title: "Company-level isolation", body: "Each company's data is separated at the database level and checked again on the server." },
      { icon: Users, title: "Roles", body: "Owner, manager, driver and accountant roles, each seeing only what they need." },
      { icon: Smartphone, title: "Install on any device", body: "A progressive web app for desktop, tablet and phone — no app store required." },
    ],
  },
];

export default function FeaturesPage() {
  return (
    <>
      <PageHero
        eyebrow="Features"
        title="The operating system for commercial fleets"
        lead="Vehicles, drivers, repairs, maintenance, invoices and expenses — connected to each other and to the people who manage them."
      />
      {GROUPS.map((g, i) => (
        <Section key={g.title} tone={i % 2 ? "muted" : "plain"}>
          <SectionHeading title={g.title} />
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {g.items.map((f) => (
              <FeatureCard key={f.title} {...f} />
            ))}
          </div>
        </Section>
      ))}
      <CtaBand />
    </>
  );
}
