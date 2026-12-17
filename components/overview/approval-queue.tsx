import Link from "next/link";
import { decideRepair } from "@/app/(dashboard)/repairs/actions";
import { formatCents } from "@/lib/money";
import { repairNumber } from "@/lib/repairs";
import type { OpenRepair } from "@/lib/services/overview";
import { Empty, Panel } from "./panel";
import { QuickApprove } from "./quick-approve";

/** Repairs waiting for a yes or no, with the estimate. Approving uses the estimate as the approved amount. */
export function ApprovalQueue({ items, unitById, title = "Waiting for your approval" }: { items: OpenRepair[]; unitById: Map<string, string>; title?: string }) {
  const total = items.reduce((s, r) => s + (r.estimated_cost_cents ?? 0), 0);
  return (
    <Panel id="approvals" title={title} href="/repairs?view=approval" action={items.length ? <p className="text-sm text-muted-foreground">{formatCents(total)} estimated in total</p> : null}>
      {items.length ? (
        <ul className="mt-4 divide-y">
          {items.map((r) => {
            const label = `repair ${repairNumber(r.number)}, Unit ${unitById.get(r.vehicle_id) ?? "?"}`;
            return (
              <li key={r.id} className="grid gap-3 py-4 first:pt-0 last:pb-0 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                <div className="min-w-0">
                  <Link href={`/repairs/${r.id}`} className="font-medium hover:underline">
                    Unit {unitById.get(r.vehicle_id) ?? "?"} · {r.title}
                  </Link>
                  <p className="text-sm text-muted-foreground">
                    {repairNumber(r.number)} · {r.vendor ?? "No shop yet"} · {r.estimated_cost_cents ? `Estimate ${formatCents(r.estimated_cost_cents)}` : "No estimate"}
                  </p>
                </div>
                <QuickApprove repairId={r.id} label={label} estimateCents={r.estimated_cost_cents} action={decideRepair.bind(null, r.id)} />
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty>Nothing is waiting for approval.</Empty>
      )}
    </Panel>
  );
}
