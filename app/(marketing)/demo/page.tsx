import type { Metadata } from "next";
import { PageHero, Section, Steps } from "@/components/marketing/sections";
import { DemoForm } from "@/components/marketing/demo-form";

export const metadata: Metadata = { title: "Request a demo", description: "See Abdirahman USA with your own vehicles and workflow." };

export default function DemoPage() {
  return (
    <>
      <PageHero eyebrow="Request a demo" title="See Abdirahman on your own fleet" lead="A 30-minute walkthrough tailored to your vehicles, your repair shops and your paperwork." />
      <Section>
        <div className="grid gap-12 lg:grid-cols-[1.3fr_1fr]">
          <div className="rounded-2xl border bg-card p-6 sm:p-8">
            <DemoForm />
          </div>
          <div>
            <h2 className="text-2xl font-extrabold">What we&apos;ll cover</h2>
            <Steps
              items={[
                { title: "Your vehicles", body: "Setting up units, drivers and documents." },
                { title: "A repair", body: "From a driver's report to a completed, invoiced repair." },
                { title: "Maintenance", body: "Schedules and overdue alerts." },
                { title: "Reporting", body: "Spend by vehicle and month." },
              ]}
            />
          </div>
        </div>
      </Section>
    </>
  );
}
