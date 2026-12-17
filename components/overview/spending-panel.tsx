import Link from "next/link";
import { MonthlyChart } from "@/components/expenses/monthly-chart";
import { RangeFilter } from "@/components/expenses/range-filter";
import { byMonth, monthsBetween, summarize, type DateRange, type RollupRow } from "@/lib/expenses";
import { formatCents } from "@/lib/money";
import { shortDate } from "@/lib/invoices";

/** Spending for a chosen period, from Invoice Cloud, with the monthly repair and maintenance chart. */
export function SpendingPanel({ rows, range, vehicle, vehicles }: { rows: RollupRow[]; range: DateRange; vehicle?: string; vehicles: { id: string; unit_number: string }[] }) {
  const spend = summarize(rows);
  const repair = summarize(rows.filter((r) => r.category === "repair")).total;
  const upkeep = summarize(rows.filter((r) => r.category === "maintenance" || r.category === "tires")).total;
  const trend = byMonth(rows, monthsBetween(range.from, range.to));
  const categories = (["repair", "maintenance", "tires"] as const).filter((c) => trend.some((m) => m[c] > 0));
  // The chart shows only repair-related categories, so its tooltip total must add up just those.
  const shown = trend.map((m) => ({ ...m, total: categories.reduce((sum, c) => sum + m[c], 0) }));
  const query = new URLSearchParams({ range: range.key, from: range.from, to: range.to, ...(vehicle ? { vehicle } : {}) }).toString();
  const unit = vehicles.find((v) => v.id === vehicle)?.unit_number;
  const filter = `from=${range.from}&to=${range.to}${vehicle ? `&vehicle=${vehicle}` : ""}`;
  return (
    <section aria-labelledby="spend-h" className="grid gap-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h2 id="spend-h" className="text-xl font-bold">
          Spending
        </h2>
        <p className="text-sm text-muted-foreground">
          {shortDate(range.from)} to {shortDate(range.to)}
          {vehicle ? ` · Unit ${unit ?? ""}` : " · all vehicles"} · from Invoice Cloud
        </p>
      </div>
      <RangeFilter action="/overview" range={range} vehicle={vehicle} vehicles={[...vehicles].sort((a, b) => a.unit_number.localeCompare(b.unit_number))} resetHref="/overview" />
      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: "Total spend", value: spend.total, href: `/expenses?${query}` },
          { label: "Repairs", value: repair, href: `/invoices?category=repair&${filter}` },
          { label: "Maintenance & tires", value: upkeep, href: `/expenses?${query}` },
          { label: "Outstanding invoices", value: spend.outstanding, href: `/invoices?status=unpaid&${filter}` },
        ].map((t) => (
          <div key={t.label} className="rounded-xl border bg-card p-5">
            <dt className="text-sm text-muted-foreground">{t.label}</dt>
            <dd className="mt-1 font-heading text-2xl font-extrabold tabular-nums [font-stretch:112%]">
              <Link href={t.href} className="hover:text-primary">
                {formatCents(t.value)}
              </Link>
            </dd>
          </div>
        ))}
      </dl>
      <div className="rounded-2xl border bg-card p-6">
        <h3 className="text-lg font-bold">Repair and maintenance spend by month</h3>
        {categories.length ? (
          <>
            <p className="mb-4 text-sm text-muted-foreground">
              Hover or tap a month for exact amounts. Full breakdown and a table view on{" "}
              <Link href={`/expenses?${query}`} className="text-primary underline underline-offset-4">
                Expenses
              </Link>
              .
            </p>
            <MonthlyChart data={shown} categories={[...categories]} label={`Repair and maintenance spending by month, ${range.label.toLowerCase()}. Exact figures are on the Expenses page.`} />
          </>
        ) : (
          <p className="mt-2 text-muted-foreground">No repair or maintenance invoices in this period yet.</p>
        )}
      </div>
    </section>
  );
}
