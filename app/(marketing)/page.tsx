import Link from "next/link";
import { BarChart3, Bell, FileText, ShieldCheck, Smartphone, Truck, Wrench, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checklist, Container, CtaBand, FeatureCard, Section, SectionHeading, Steps } from "@/components/marketing/sections";
import { DashboardPreview } from "@/components/marketing/dashboard-preview";
import { PhonePreview } from "@/components/marketing/phone-preview";
import { DemoForm } from "@/components/marketing/demo-form";

const BENEFITS = [
  { icon: Truck, title: "Every vehicle in one place", body: "Unit numbers, VINs, mileage, documents, assigned drivers and status for trucks, trailers and vans." },
  { icon: Wrench, title: "Repairs with a paper trail", body: "From the driver's report to manager approval and the final invoice — every step recorded on the vehicle." },
  { icon: FileText, title: "Invoice Cloud", body: "Store original invoices and receipts privately, link them to vehicles and repairs, and spot duplicates." },
  { icon: Bell, title: "Maintenance that doesn't slip", body: "Schedules by mileage or date, with overdue and upcoming service on your dashboard." },
  { icon: BarChart3, title: "Know what each truck costs", body: "Repair and maintenance spend by month and by vehicle, with labor and parts split out." },
  { icon: ShieldCheck, title: "Private by design", body: "Your company's records are isolated from every other company, with role-based access for your team." },
];

const STEPS = [
  { title: "Driver reports", body: "A driver logs the problem from their phone, with photos." },
  { title: "Manager reviews", body: "The manager assigns a repair shop and records the estimate." },
  { title: "Repair approved", body: "An authorized manager approves; progress is tracked." },
  { title: "Invoice filed", body: "The invoice is uploaded, linked and saved to the vehicle's history." },
];

export default function HomePage() {
  return (
    <>
      <section className="relative overflow-hidden bg-navy-950 text-white">
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,oklch(1_0_0/5%)_1px,transparent_1px),linear-gradient(to_bottom,oklch(1_0_0/5%)_1px,transparent_1px)] bg-[size:48px_48px]" />
        <Container className="relative grid items-center gap-12 py-16 sm:py-20 lg:grid-cols-[1fr_1.1fr] lg:py-24">
          <div>
            <h1 className="text-4xl font-extrabold leading-[1.04] sm:text-5xl lg:text-[3.4rem]">
              Your Fleet. Your Repairs. Your Business. One Platform.
            </h1>
            <p className="mt-6 max-w-xl text-lg text-white/75">
              Take control of your commercial fleet with centralized vehicle management, streamlined repairs, digital invoices and
              intelligent maintenance tracking.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg" className="h-12 px-6 text-base">
                <Link href="/demo">Request a demo</Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="h-12 border-white/40 bg-transparent px-6 text-base text-white hover:bg-white/10 hover:text-white">
                <Link href="/register">Create an account</Link>
              </Button>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/70">
              <li>Works on desktop, tablet and phone</li>
              <li>Owners, managers, drivers and accountants</li>
            </ul>
          </div>
          <DashboardPreview />
        </Container>
      </section>

      <Section>
        <SectionHeading
          title="Everything your fleet runs on, without the paperwork"
          lead="Replace spreadsheets, glovebox receipts and phone tag with one shared record for every vehicle and repair."
        />
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {BENEFITS.map((b) => (
            <FeatureCard key={b.title} {...b} />
          ))}
        </div>
      </Section>

      <Section tone="muted" id="how-it-works">
        <SectionHeading title="How a repair moves through Abdirahman" lead="Every handoff is logged against the vehicle, so nothing depends on someone's memory." />
        <Steps items={STEPS} />
      </Section>

      <Section>
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <div>
            <SectionHeading
              title="A driver portal that works from the cab"
              lead="Drivers install Abdirahman on their phone from the browser — no app store needed — and get large, simple controls."
            />
            <Checklist
              className="mt-8"
              items={[
                "See their assigned truck and its documents",
                "Report a problem with photos in under a minute",
                "Update mileage and upload fuel or repair receipts",
                "Follow the status of their repair requests",
              ]}
            />
            <Button asChild variant="outline" size="lg" className="mt-8 h-11 px-5 text-base">
              <Link href="/driver-solutions">
                <Smartphone aria-hidden /> Driver solutions
              </Link>
            </Button>
          </div>
          <PhonePreview />
        </div>
      </Section>

      <Section tone="muted">
        <div className="grid gap-12 lg:grid-cols-[1fr_1.2fr]">
          <div>
            <SectionHeading title="Built for each person who touches the truck" />
            <dl className="mt-8 grid gap-5">
              {[
                ["Fleet owners", "Full view of vehicles, costs, team and settings."],
                ["Fleet managers", "Vehicles, drivers, repairs and maintenance."],
                ["Drivers", "Their assigned vehicles and repair reporting."],
                ["Accountants", "Invoices, expenses and financial reports."],
              ].map(([t, d]) => (
                <div key={t} className="pl-9">
                  <dt className="relative font-bold">
                    <Users className="absolute top-0.5 -left-9 size-5 text-primary" aria-hidden />
                    {t}
                  </dt>
                  <dd className="text-muted-foreground">{d}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div id="demo" className="rounded-2xl border bg-card p-6 sm:p-8">
            <h2 className="text-2xl font-extrabold">Request a demo</h2>
            <p className="mt-2 mb-6 text-muted-foreground">We&apos;ll walk you through Abdirahman with your own vehicles and workflow.</p>
            <DemoForm />
          </div>
        </div>
      </Section>

      <CtaBand />
    </>
  );
}
