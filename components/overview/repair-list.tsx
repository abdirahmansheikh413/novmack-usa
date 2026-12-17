import Link from "next/link";
import { RepairStatusBadge } from "@/components/repairs/repair-status-badge";
import { formatCents } from "@/lib/money";
import type { OpenRepair } from "@/lib/services/overview";
import { Empty, Panel } from "./panel";

/** A short list of repairs; each row opens the repair. */
export function RepairList({
  id,
  title,
  items,
  unitById,
  empty,
  detail = "status",
  limit = 6,
  href = "/repairs",
}: {
  id: string;
  title: string;
  items: OpenRepair[];
  unitById: Map<string, string>;
  empty: string;
  detail?: "status" | "shop";
  limit?: number;
  href?: string;
}) {
  return (
    <Panel id={id} title={title} href={href} action={items.length > limit ? <Link href={href} className="text-sm text-primary hover:underline">See all {items.length}</Link> : null}>
      {items.length ? (
        <ul className="mt-4 grid gap-3">
          {items.slice(0, limit).map((r) => (
            <li key={r.id}>
              <Link href={`/repairs/${r.id}`} className="flex items-center justify-between gap-3 text-sm hover:underline">
                <span className="min-w-0 truncate">
                  <span className="font-medium">Unit {unitById.get(r.vehicle_id) ?? "?"}</span> · {r.title}
                  {r.priority === "critical" ? <span className="ml-1 font-semibold text-destructive">(unsafe)</span> : null}
                </span>
                {detail === "shop" ? (
                  <span className="shrink-0 text-muted-foreground">
                    {r.vendor ?? "No shop yet"}
                    {r.estimated_cost_cents ? ` · ${formatCents(r.estimated_cost_cents)}` : ""}
                  </span>
                ) : (
                  <RepairStatusBadge status={r.status} />
                )}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>{empty}</Empty>
      )}
    </Panel>
  );
}
