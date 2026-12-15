import Link from "next/link";
import { RANGE_PRESETS, type DateRange } from "@/lib/expenses";
import { buttonVariants } from "@/components/ui/button";

const control = "h-11 w-full rounded-lg border border-input bg-background px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30";

/**
 * Date range + vehicle filter, one row above the figures. A plain GET form: works without
 * JavaScript, and the URL can be bookmarked or shared. Custom dates apply when "Custom dates" is chosen.
 */
export function RangeFilter({ action, range, vehicle, vehicles, resetHref }: { action: string; range: DateRange; vehicle?: string; vehicles: { id: string; unit_number: string }[]; resetHref?: string }) {
  return (
    <form method="get" action={action} className="grid gap-3 rounded-2xl border bg-card p-4 sm:grid-cols-2 lg:grid-cols-[repeat(4,minmax(0,1fr))_auto]" aria-label="Filter figures">
      <div className="grid gap-1.5">
        <label htmlFor="rf-range" className="text-sm font-medium">
          Period
        </label>
        <select id="rf-range" name="range" defaultValue={range.key} className={control}>
          {Object.entries(RANGE_PRESETS).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <div className="grid gap-1.5">
        <label htmlFor="rf-from" className="text-sm font-medium">
          From <span className="font-normal text-muted-foreground">(custom)</span>
        </label>
        <input id="rf-from" name="from" type="date" defaultValue={range.from} className={control} />
      </div>
      <div className="grid gap-1.5">
        <label htmlFor="rf-to" className="text-sm font-medium">
          To <span className="font-normal text-muted-foreground">(custom)</span>
        </label>
        <input id="rf-to" name="to" type="date" defaultValue={range.to} className={control} />
      </div>
      <div className="grid gap-1.5">
        <label htmlFor="rf-vehicle" className="text-sm font-medium">
          Vehicle
        </label>
        <select id="rf-vehicle" name="vehicle" defaultValue={vehicle ?? ""} className={control}>
          <option value="">All vehicles</option>
          {vehicles.map((v) => (
            <option key={v.id} value={v.id}>
              Unit {v.unit_number}
            </option>
          ))}
        </select>
      </div>
      <div className="flex gap-2 self-end">
        <button type="submit" className={buttonVariants({ size: "lg", className: "h-11 flex-1" })}>
          Apply
        </button>
        {resetHref ? (
          <Link href={resetHref} className={buttonVariants({ size: "lg", variant: "ghost", className: "h-11" })}>
            Reset
          </Link>
        ) : null}
      </div>
    </form>
  );
}
