import Link from "next/link";
import { CATEGORY_LABELS, STATUS_LABELS, STATUS_TONE, type VehicleCategory, type VehicleStatus } from "@/lib/fleet";
import type { FleetVehicle } from "@/lib/services/overview";
import { cn } from "@/lib/utils";
import { Empty, Panel } from "./panel";

const ORDER: VehicleStatus[] = ["active", "under_repair", "maintenance_due", "out_of_service"];
const BAR: Record<VehicleStatus, string> = {
  active: "bg-success",
  under_repair: "bg-primary",
  maintenance_due: "bg-warning",
  out_of_service: "bg-destructive",
  archived: "bg-muted-foreground",
};

export function countByStatus(fleet: FleetVehicle[]) {
  return Object.fromEntries(ORDER.map((s) => [s, fleet.filter((v) => v.status === s).length])) as Record<VehicleStatus, number>;
}

export function FleetStatus({ fleet }: { fleet: FleetVehicle[] }) {
  const by = countByStatus(fleet);
  const max = Math.max(1, ...Object.values(by));
  const kinds = Object.entries(fleet.reduce<Record<string, number>>((acc, v) => ((acc[v.category] = (acc[v.category] ?? 0) + 1), acc), {})).sort((a, b) => b[1] - a[1]) as [
    VehicleCategory,
    number,
  ][];
  return (
    <Panel id="by-status" title="Fleet by status">
      {fleet.length ? (
        <ul className="mt-4 grid gap-3">
          {ORDER.map((s) => (
            <li key={s}>
              <Link href={`/fleet?status=${s}`} className="group grid grid-cols-[9rem_1fr_2.5rem] items-center gap-3 rounded-md">
                <span className="text-sm group-hover:underline">{STATUS_LABELS[s]}</span>
                <span className="h-3 overflow-hidden rounded-full bg-muted" aria-hidden>
                  <span className={cn("block h-full rounded-full", BAR[s])} style={{ width: `${(by[s] / max) * 100}%` }} />
                </span>
                <span className={cn("rounded-full px-2 py-0.5 text-center text-xs font-semibold tabular-nums", STATUS_TONE[s])}>{by[s]}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>No vehicles yet.</Empty>
      )}
      {kinds.length ? <p className="mt-5 text-sm text-muted-foreground">{kinds.map(([c, n]) => `${n} ${CATEGORY_LABELS[c].toLowerCase()}${n === 1 ? "" : "s"}`).join(" · ")}</p> : null}
    </Panel>
  );
}
