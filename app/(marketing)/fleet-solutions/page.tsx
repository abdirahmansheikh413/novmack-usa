import type { Metadata } from "next";
import { Checklist, CtaBand, PageHero, Section, SectionHeading, Steps } from "@/components/marketing/sections";

export const metadata: Metadata = { title: "Fleet solutions", description: "Fleet management for owners and managers of commercial trucks, trailers and vans." };

export default function FleetSolutionsPage() {
  return (
    <>
      <PageHero
        eyebrow="Fleet solutions"
        title="Know which trucks are ready, which are down and what they cost"
        lead="For owners and managers running semi-trucks, trailers, box trucks and commercial vans."
      />
      <Section>
        <div className="grid gap-12 lg:grid-cols-2">
          <div>
            <SectionHeading title="One record per vehicle" lead="Everything about a unit lives on its profile: overview, documents, repair history, maintenance history and expenses." />
          </div>
          <Checklist
            items={[
              "Statuses: active, under repair, maintenance due, out of service, archived",
              "Search and filter by unit, VIN, category, status or driver",
              "Registration documents and photos stored privately",
              "Archive vehicles you've sold without losing their history",
              "Assign drivers and see who drove what, and when",
            ]}
          />
        </div>
      </Section>
      <Section tone="muted">
        <SectionHeading title="A dashboard built from your own records" lead="Every figure is calculated from your data — nothing is estimated or typed in twice." />
        <Steps
          items={[
            { title: "Availability", body: "Total, active and under-repair vehicles at a glance." },
            { title: "Maintenance", body: "Upcoming and overdue service across the fleet." },
            { title: "Spend", body: "Monthly repair expenses and the trend over time." },
            { title: "Invoices", body: "What's outstanding and what's been paid." },
          ]}
        />
      </Section>
      <CtaBand />
    </>
  );
}
