import type { LucideIcon } from "lucide-react";
import { Construction } from "lucide-react";

/** Clearly marks a section that isn't built yet, as the brief requires. */
export function ComingSoon({ title, body, icon: Icon, milestone }: { title: string; body: string; icon: LucideIcon; milestone: number }) {
  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="text-3xl font-extrabold">{title}</h1>
      <div className="mt-6 grid place-items-center rounded-2xl border border-dashed bg-card px-6 py-16 text-center">
        <div className="grid size-14 place-items-center rounded-2xl bg-primary/12 text-primary">
          <Icon className="size-7" aria-hidden />
        </div>
        <h2 className="mt-5 text-xl font-bold">Not available yet</h2>
        <p className="mt-2 max-w-md text-muted-foreground">{body}</p>
        <p className="mt-5 inline-flex items-center gap-2 rounded-full bg-muted px-3 py-1.5 text-sm font-medium">
          <Construction className="size-4" aria-hidden /> Arriving in Milestone {milestone}
        </p>
      </div>
    </div>
  );
}
