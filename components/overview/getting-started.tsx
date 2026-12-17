import Link from "next/link";
import { CheckCircle2, Circle } from "lucide-react";

export type Step = { done: boolean; title: string; body: string; href?: string };

/** Setup checklist for a new company. Hidden once every step is done. */
export function GettingStarted({ steps }: { steps: Step[] }) {
  if (steps.every((s) => s.done)) return null;
  return (
    <section className="rounded-2xl border bg-card p-6" aria-labelledby="setup">
      <h2 id="setup" className="text-lg font-bold">
        Getting started
      </h2>
      <ol className="mt-2 divide-y">
        {steps.map((s) => (
          <li key={s.title} className="flex gap-4 py-4">
            {s.done ? <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" aria-label="Done" /> : <Circle className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-label="To do" />}
            <div>
              {s.href && !s.done ? (
                <Link href={s.href} className="font-semibold text-primary hover:underline">
                  {s.title}
                </Link>
              ) : (
                <p className="font-semibold">{s.title}</p>
              )}
              <p className="text-sm text-muted-foreground">{s.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
