import Link from "next/link";
import { describeDue, DUE_LABELS, DUE_TONE, scheduleName } from "@/lib/maintenance";
import type { DueItem } from "@/lib/services/overview";
import { cn } from "@/lib/utils";
import { Empty, Panel } from "./panel";

export function MaintenanceDue({ items, scheduleCount, unitById, limit = 6 }: { items: DueItem[]; scheduleCount: number; unitById: Map<string, string>; limit?: number }) {
  return (
    <Panel id="maint-due" title="Maintenance due" href="/maintenance">
      {items.length ? (
        <ul className="mt-4 grid gap-3">
          {items.slice(0, limit).map((s) => (
            <li key={s.id}>
              <Link href={`/fleet/${s.vehicle_id}?tab=maintenance`} className="flex items-center justify-between gap-3 text-sm hover:underline">
                <span className="min-w-0 truncate">
                  <span className="font-medium">Unit {unitById.get(s.vehicle_id)}</span> · {scheduleName(s)} · {describeDue(s.due)}
                </span>
                <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold", DUE_TONE[s.due.state])}>{DUE_LABELS[s.due.state]}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>{scheduleCount ? "Nothing overdue or due in the next 1,000 miles or 14 days." : "No maintenance schedules yet."}</Empty>
      )}
    </Panel>
  );
}
