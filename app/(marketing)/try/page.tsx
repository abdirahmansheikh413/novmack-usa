import type { Metadata } from "next";
import Link from "next/link";
import { Building2, Calculator, ClipboardList, Truck } from "lucide-react";
import { PageHero, Section } from "@/components/marketing/sections";
import { Button } from "@/components/ui/button";
import { DEMO_ACCOUNTS, DEMO_ROLES, demoEnabled, type DemoRole } from "@/lib/demo";
import { startDemo } from "./actions";

export const metadata: Metadata = { title: "Try the demo", description: "Look around Abdirahman USA with a fictional sample fleet." };

const ICONS: Record<DemoRole, typeof Truck> = { owner: Building2, manager: ClipboardList, accountant: Calculator, driver: Truck };
const ERRORS: Record<string, string> = {
  busy: "Too many demo sign-ins from your network in the last hour. Please try again later.",
  unavailable: "The demo couldn't start just now. Please try again in a minute.",
};

export default async function TryPage({ searchParams }: { searchParams: Promise<{ error?: string; closed?: string }> }) {
  const { error, closed } = await searchParams;
  if (!demoEnabled()) {
    return (
      <>
        <PageHero eyebrow="Demo" title="The demo isn't open right now" lead={closed ? "Your demo session has ended." : "We open the sample fleet for scheduled walkthroughs."} />
        <Section>
          <div className="flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href="/demo">Request a demo</Link>
            </Button>
            {closed && (
              <form action="/auth/signout" method="post">
                <Button type="submit" size="lg" variant="outline">
                  Sign out
                </Button>
              </form>
            )}
          </div>
        </Section>
      </>
    );
  }
  return (
    <>
      <PageHero
        eyebrow="Try the demo"
        title="Look around with a sample fleet"
        lead="Pick a role to sign in to Demo Fleet, a fictional company with ten vehicles, six drivers and six months of repairs and invoices. No account needed."
      />
      <Section>
        {error && ERRORS[error] && (
          <p role="alert" className="mb-6 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm">
            {ERRORS[error]}
          </p>
        )}
        <ul className="grid gap-4 sm:grid-cols-2">
          {DEMO_ROLES.map((role) => {
            const Icon = ICONS[role];
            const a = DEMO_ACCOUNTS[role];
            return (
              <li key={role} className="flex flex-col rounded-2xl border bg-card p-6">
                <Icon aria-hidden className="size-7 text-primary" />
                <h2 className="mt-3 text-xl font-bold">{a.label}</h2>
                <p className="mt-1 flex-1 text-muted-foreground">{a.blurb}</p>
                <form action={startDemo} className="mt-5">
                  <input type="hidden" name="role" value={role} />
                  <Button type="submit" size="lg" className="w-full sm:w-auto">
                    Try as {a.label.toLowerCase()}
                  </Button>
                </form>
              </li>
            );
          })}
        </ul>
        <div className="mt-8 rounded-xl bg-muted p-5 text-sm text-muted-foreground">
          <p className="font-semibold text-foreground">Good to know</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>Everything in the demo is made up. Other visitors use the same sample company and can see what you change.</li>
            <li>The sample data is reset from time to time.</li>
            <li>File uploads and invitations are turned off. Please don&apos;t enter real personal information.</li>
          </ul>
        </div>
      </Section>
    </>
  );
}
