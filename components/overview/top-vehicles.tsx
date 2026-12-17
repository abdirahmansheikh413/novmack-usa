import Link from "next/link";
import { byVehicle, type DateRange, type RollupRow } from "@/lib/expenses";
import { formatCents } from "@/lib/money";
import { Empty, Panel } from "./panel";

/** The vehicles that cost the most in the chosen period. */
export function TopVehicles({ rows, range, unitById, limit = 5 }: { rows: RollupRow[]; range: DateRange; unitById: Map<string, string>; limit?: number }) {
  const top = byVehicle(rows).filter((v) => v.vehicleId && v.total > 0).slice(0, limit);
  return (
    <Panel id="top-vehicles" title="Most expensive vehicles" href={`/expenses?range=${range.key}&from=${range.from}&to=${range.to}`}>
      <p className="mt-1 text-sm text-muted-foreground">{range.label}, all invoices and receipts</p>
      {top.length ? (
        <ol className="mt-4 grid gap-3">
          {top.map((v, i) => (
            <li key={v.vehicleId}>
              <Link href={`/fleet/${v.vehicleId}`} className="flex items-center justify-between gap-3 text-sm hover:underline">
                <span>
                  <span className="mr-2 text-muted-foreground tabular-nums">{i + 1}.</span>
                  <span className="font-medium">Unit {unitById.get(v.vehicleId!) ?? "?"}</span> · {v.count} {v.count === 1 ? "bill" : "bills"}
                </span>
                <span className="font-semibold tabular-nums">{formatCents(v.total)}</span>
              </Link>
            </li>
          ))}
        </ol>
      ) : (
        <Empty>No spending linked to a vehicle in this period.</Empty>
      )}
    </Panel>
  );
}
