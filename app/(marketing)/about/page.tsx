import type { Metadata } from "next";
import { Checklist, CtaBand, PageHero, Section } from "@/components/marketing/sections";

export const metadata: Metadata = { title: "About", description: "Why Abdirahman USA is building one platform for fleet operations." };

export default function AboutPage() {
  return (
    <>
      <PageHero
        eyebrow="About Abdirahman USA"
        title="Built for the people who keep freight moving"
        lead="Running a trucking business still means invoices in the cab, repair history in someone's head and spreadsheets nobody trusts. Abdirahman replaces that with one shared record."
      />
      <Section>
        <div className="grid gap-12 lg:grid-cols-2">
          <div className="space-y-5 text-lg text-muted-foreground">
            <p>
              Abdirahman USA is a fleet management platform for commercial trucking companies. It brings vehicles, drivers, repairs,
              maintenance, invoices and expenses together so owners, managers, drivers and accountants work from the same facts.
            </p>
            <p>We&apos;re starting with the essentials and building carefully, with security and data ownership designed in from day one.</p>
          </div>
          <div>
            <h2 className="text-2xl font-extrabold">What we believe</h2>
            <Checklist
              className="mt-6"
              items={[
                "Every repair should be recorded once, by the person who handled it",
                "Small fleets deserve the same tools as large carriers",
                "Software should work in the cab and the shop, not just the office",
                "Your company's data belongs to your company",
              ]}
            />
          </div>
        </div>
      </Section>
      <CtaBand />
    </>
  );
}
