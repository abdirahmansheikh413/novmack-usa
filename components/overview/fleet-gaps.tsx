import Link from "next/link";
import { STATUS_LABELS, STATUS_TONE } from "@/lib/fleet";
import type { FleetVehicle } from "@/lib/services/overview";
import { cn } from "@/lib/utils";
import { Empty, Panel } from "./panel";

/**
 * Trucks that can't work today, and powered vehicles with nobody assigned. Trailers are left out of
 * "no driver", since a trailer isn't assigned to a driver.
 */
export function FleetGaps({ fleet }: { fleet: FleetVehicle[] }) {
  const down = fleet.filter((v) => v.status === "out_of_service" || v.status === "under_repair");
  const noDriver = fleet.filter((v) => !v.assigned && v.category !== "trailer" && v.status === "active");
  return (
    <Panel id="fleet-gaps" title="Trucks not working" href="/fleet">
      {down.length || noDriver.length ? (
        <div className="mt-4 grid gap-5">
          {down.length ? (
            <ul className="grid gap-3" aria-label="Out of service or in the shop">
              {down.map((v) => (
                <li key={v.id}>
                  <Link href={`/fleet/${v.id}`} className="flex items-center justify-between gap-3 text-sm hover:underline">
                    <span className="font-medium">Unit {v.unit_number}</span>
                    <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", STATUS_TONE[v.status])}>{STATUS_LABELS[v.status]}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
          {noDriver.length ? (
            <div>
              <h3 className="text-sm font-semibold">No driver assigned</h3>
              <p className="mt-1 text-sm">
                {noDriver.map((v, i) => (
                  <span key={v.id}>
                    {i ? ", " : ""}
                    <Link href={`/fleet/${v.id}`} className="text-primary hover:underline">
                      Unit {v.unit_number}
                    </Link>
                  </span>
                ))}
              </p>
            </div>
          ) : null}
        </div>
      ) : (
        <Empty>Every truck is working and has a driver.</Empty>
      )}
    </Panel>
  );
}
