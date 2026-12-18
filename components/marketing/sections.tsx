import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function Container({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("mx-auto w-full max-w-7xl px-4 sm:px-6", className)}>{children}</div>;
}

export function Section({ className, children, tone = "plain", id }: { className?: string; children: React.ReactNode; tone?: "plain" | "muted" | "navy"; id?: string }) {
  return (
    <section
      id={id}
      className={cn(
        "py-16 sm:py-24",
        tone === "muted" && "bg-muted",
        tone === "navy" && "bg-navy-950 text-white [--muted-foreground:oklch(0.8_0.03_262)]",
        className,
      )}
    >
      <Container>{children}</Container>
    </section>
  );
}

export function SectionHeading({ title, lead, className }: { title: string; lead?: string; className?: string }) {
  return (
    <div className={cn("max-w-3xl", className)}>
      <h2 className="text-3xl font-extrabold leading-[1.08] sm:text-4xl">{title}</h2>
      {lead ? <p className="mt-4 text-lg text-muted-foreground">{lead}</p> : null}
    </div>
  );
}

export function PageHero({ eyebrow, title, lead, children }: { eyebrow: string; title: string; lead: string; children?: React.ReactNode }) {
  return (
    <section className="bg-navy-950 py-16 text-white sm:py-24">
      <Container>
        <p className="mb-4 font-semibold text-blue-bright">{eyebrow}</p>
        <h1 className="max-w-4xl text-4xl font-extrabold leading-[1.05] sm:text-5xl">{title}</h1>
        <p className="mt-5 max-w-2xl text-lg text-white/75">{lead}</p>
        {children}
      </Container>
    </section>
  );
}

export function FeatureCard({ icon: Icon, title, body }: { icon: LucideIcon; title: string; body: string }) {
  return (
    <div className="rounded-xl border bg-card p-6">
      <div className="mb-4 grid size-11 place-items-center rounded-lg bg-primary text-primary-foreground">
        <Icon className="size-5" aria-hidden />
      </div>
      <h3 className="text-lg font-bold">{title}</h3>
      <p className="mt-2 text-muted-foreground">{body}</p>
    </div>
  );
}

export function CtaBand({ title = "See Abdirahman on your own fleet", lead = "A 30-minute walkthrough with your vehicles, your repair shops and your paperwork." }) {
  return (
    <Section tone="navy">
      <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div className="max-w-2xl">
          <h2 className="text-3xl font-extrabold sm:text-4xl">{title}</h2>
          <p className="mt-3 text-lg text-white/75">{lead}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button asChild size="lg" className="h-11 px-5 text-base">
            <Link href="/demo">Request a demo</Link>
          </Button>
          <Button asChild size="lg" variant="outline" className="h-11 border-white/40 bg-transparent px-5 text-base text-white hover:bg-white/10 hover:text-white">
            <Link href="/register">Create an account</Link>
          </Button>
        </div>
      </div>
    </Section>
  );
}

export function Steps({ items }: { items: { title: string; body: string }[] }) {
  return (
    <ol className="mt-10 grid gap-0 border-t-4 border-primary sm:grid-cols-2 lg:grid-cols-4">
      {items.map((s, i) => (
        <li key={s.title} className="pt-6 pr-6 pb-4">
          <span className="text-sm font-semibold text-primary">Step {i + 1}</span>
          <h3 className="mt-1 text-lg font-bold">{s.title}</h3>
          <p className="mt-2 text-muted-foreground">{s.body}</p>
        </li>
      ))}
    </ol>
  );
}

export function Checklist({ items, className }: { items: string[]; className?: string }) {
  return (
    <ul className={cn("grid gap-3", className)}>
      {items.map((t) => (
        <li key={t} className="flex gap-3">
          <span aria-hidden className="mt-1 grid size-5 shrink-0 place-items-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
            ✓
          </span>
          <span>{t}</span>
        </li>
      ))}
    </ul>
  );
}
