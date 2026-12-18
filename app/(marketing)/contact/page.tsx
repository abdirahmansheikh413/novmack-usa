import type { Metadata } from "next";
import { PageHero, Section } from "@/components/marketing/sections";
import { ContactForm } from "@/components/marketing/contact-form";

export const metadata: Metadata = { title: "Contact", description: "Get in touch with the Abdirahman USA team." };

export default function ContactPage() {
  return (
    <>
      <PageHero eyebrow="Contact" title="Talk to the Abdirahman team" lead="Questions about the platform, pricing or getting started — we reply within one business day." />
      <Section>
        <div className="grid gap-12 lg:grid-cols-[1.3fr_1fr]">
          <div className="rounded-2xl border bg-card p-6 sm:p-8">
            <ContactForm />
          </div>
          <div className="space-y-8">
            <div>
              <h2 className="text-xl font-bold">Sales and demos</h2>
              <p className="mt-2 text-muted-foreground">Want to see Abdirahman with your own fleet? Request a demo and we&apos;ll set up a walkthrough.</p>
            </div>
            <div>
              <h2 className="text-xl font-bold">Existing customers</h2>
              <p className="mt-2 text-muted-foreground">Signed-in users can reach us from Settings inside the app.</p>
            </div>
          </div>
        </div>
      </Section>
    </>
  );
}
