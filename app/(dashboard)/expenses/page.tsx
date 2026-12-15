import type { Metadata } from "next";
import Link from "next/link";
import { BarChart3, Download } from "lucide-react";
import { requireCapability } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { loadRollup } from "@/lib/services/invoices";
import { byCategory, byMonth, byVehicle, monthLabel, monthsBetween, percent, resolveRange, summarize } from "@/lib/expenses";
import { CATEGORY_COLOR, CATEGORY_LABELS, EXPENSE_CATEGORIES, shortDate } from "@/lib/invoices";
import { todayISO } from "@/lib/maintenance";
import { formatCents } from "@/lib/money";
import { MonthlyChart } from "@/components/expenses/monthly-chart";
import { RangeFilter } from "@/components/expenses/range-filter";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Expenses" };

export default async function ExpensesPage({ searchParams }: { searchParams: Promise<{ range?: string; from?: string; to?: string; vehicle?: string }> }) {
  const { membership } = await requireCapability("expenses.read");
  const org = membership.organizationId;
  const sp = await searchParams;
  const today = todayISO();
  const range = resolveRange(sp, today);
  const vehicle = /^[0-9a-f-]{36}$/.test(sp.vehicle ?? "") ? sp.vehicle : undefined;
  const supabase = await createClient();
  const [rows, { data: vehicles }, { count: reviewCount }] = await Promise.all([
    loadRollup(supabase, org, range.from, range.to, vehicle),
    supabase.from("vehicles").select("id, unit_number, make, model").eq("organization_id", org).order("unit_number"),
    supabase.from("invoices").select("id", { count: "exact", head: true }).eq("organization_id", org).eq("needs_review", true).neq("status", "void"),
  ]);
  const t = summarize(rows);
  const months = monthsBetween(range.from, range.to);
  const monthly = byMonth(rows, months);
  const categories = EXPENSE_CATEGORIES.filter((c) => monthly.some((m) => m[c] > 0));
  const perVehicle = byVehicle(rows);
  const perCategory = byCategory(rows);
  const unit = new Map((vehicles ?? []).map((v) => [v.id, v]));
  const selected = vehicle ? unit.get(vehicle) : undefined;
  const query = new URLSearchParams({ range: range.key, from: range.from, to: range.to, ...(vehicle ? { vehicle } : {}) }).toString();
  const invoiceLink = (extra: Record<string, string>) => `/invoices?${new URLSearchParams({ from: range.from, to: range.to, ...(vehicle ? { vehicle } : {}), ...extra })}`;
  const maxVehicle = perVehicle[0]?.total ?? 0;
  const parts: [string, number][] = [
    ["Labor", t.labor],
    ["Parts", t.parts],
    ["Other / fees", t.other],
    ["Tax", t.tax],
  ];

  return (
    <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold">Expenses</h1>
          <p className="mt-1 text-muted-foreground">
            {selected ? `Unit ${selected.unit_number}, ` : "All vehicles, "}
            {shortDate(range.from)} to {shortDate(range.to)}. Counted from invoices and receipts; void ones are left out.
          </p>
        </div>
        <a href={`/api/expenses/export?${query}`} className={buttonVariants({ size: "lg", variant: "outline", className: "h-11" })}>
          <Download aria-hidden /> Export CSV
        </a>
      </div>

      <RangeFilter action="/expenses" range={range} vehicle={vehicle} vehicles={vehicles ?? []} resetHref="/expenses" />

      {reviewCount ? (
        <p className="rounded-xl border border-primary/40 bg-primary/5 px-4 py-3 text-sm">
          {reviewCount} driver {reviewCount === 1 ? "receipt is" : "receipts are"} counted here but not reviewed yet.{" "}
          <Link href="/invoices?review=1" className="font-medium text-primary underline underline-offset-4">
            Review them
          </Link>
        </p>
      ) : null}

      {rows.length === 0 ? (
        <div className="grid place-items-center rounded-2xl border border-dashed bg-card px-6 py-16 text-center">
          <div className="grid size-14 place-items-center rounded-2xl bg-primary/12 text-primary">
            <BarChart3 className="size-7" aria-hidden />
          </div>
          <h2 className="mt-5 text-xl font-bold">No spending in this period</h2>
          <p className="mt-2 max-w-md text-muted-foreground">Figures come from Invoice Cloud. Add invoices, or pick a wider period.</p>
          <Link href="/invoices/new" className={buttonVariants({ size: "lg", className: "mt-6 h-11" })}>
            Add an invoice
          </Link>
        </div>
      ) : (
        <>
          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Tile label="Total spend" value={formatCents(t.total)} note={`${t.invoices} ${t.invoices === 1 ? "invoice" : "invoices"}, ${t.receipts} ${t.receipts === 1 ? "receipt" : "receipts"}`} />
            <Tile label="Paid" value={formatCents(t.paid)} note={`${percent(t.paid, t.total)}% of spend`} href={invoiceLink({ status: "paid" })} />
            <Tile label="Outstanding" value={formatCents(t.outstanding)} note="Unpaid invoices in this period" href={invoiceLink({ status: "unpaid" })} />
            <Tile label="Average per month" value={formatCents(Math.round(t.total / Math.max(months.length, 1)))} note={`Over ${months.length} ${months.length === 1 ? "month" : "months"}`} />
          </dl>

          <section className="rounded-2xl border bg-card p-5 sm:p-6" aria-labelledby="monthly-h">
            <h2 id="monthly-h" className="text-lg font-bold">
              Spending by month
            </h2>
            <p className="mb-4 text-sm text-muted-foreground">Stacked by category. Hover or tap a month for exact amounts.</p>
            <MonthlyChart data={monthly} categories={categories} label={`Monthly spending by category, ${range.label.toLowerCase()}. The same figures are in the table below.`} />
            <details className="mt-4 rounded-xl border">
              <summary className="flex min-h-11 cursor-pointer items-center px-4 text-sm font-medium">Show as a table</summary>
              <div className="overflow-x-auto px-4 pb-4">
                <table className="w-full min-w-[36rem] text-sm">
                  <caption className="sr-only">Spending by month and category</caption>
                  <thead>
                    <tr className="border-b text-left text-muted-foreground">
                      <th scope="col" className="py-2 pr-3 font-medium">
                        Month
                      </th>
                      {categories.map((c) => (
                        <th key={c} scope="col" className="py-2 pr-3 text-right font-medium">
                          {CATEGORY_LABELS[c]}
                        </th>
                      ))}
                      <th scope="col" className="py-2 text-right font-medium">
                        Total
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {monthly.map((m) => (
                      <tr key={m.month} className="border-b last:border-0">
                        <th scope="row" className="py-2 pr-3 text-left font-normal">
                          {monthLabel(m.month, true)}
                        </th>
                        {categories.map((c) => (
                          <td key={c} className="py-2 pr-3 text-right tabular-nums">
                            {m[c] ? formatCents(m[c]) : "—"}
                          </td>
                        ))}
                        <td className="py-2 text-right font-semibold tabular-nums">{formatCents(m.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-2xl border bg-card p-5 sm:p-6" aria-labelledby="split-h">
              <h2 id="split-h" className="text-lg font-bold">
                Labor vs parts
              </h2>
              <dl className="mt-4 grid grid-cols-2 gap-3">
                {parts.map(([label, cents]) => (
                  <div key={label} className="rounded-xl bg-muted p-3">
                    <dt className="text-sm text-muted-foreground">{label}</dt>
                    <dd className="text-xl font-extrabold tabular-nums">{formatCents(cents)}</dd>
                    <dd className="text-sm text-muted-foreground">{percent(cents, t.total)}% of spend</dd>
                  </div>
                ))}
              </dl>
              <h3 className="mt-6 mb-2 font-bold">By category</h3>
              <ul className="grid gap-2">
                {perCategory.map((c) => (
                  <li key={c.category} className="flex items-center justify-between gap-3 text-sm">
                    <span className="flex items-center gap-2">
                      <span className="size-3 rounded-sm" style={{ background: CATEGORY_COLOR[c.category] }} aria-hidden />
                      <Link href={invoiceLink({ category: c.category })} className="underline-offset-4 hover:underline">
                        {CATEGORY_LABELS[c.category]}
                      </Link>
                      <span className="text-muted-foreground">({c.count})</span>
                    </span>
                    <span className="tabular-nums">
                      {formatCents(c.total)} <span className="text-muted-foreground">· {percent(c.total, t.total)}%</span>
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="rounded-2xl border bg-card p-5 sm:p-6" aria-labelledby="veh-h">
              <h2 id="veh-h" className="text-lg font-bold">
                {vehicle ? "This vehicle" : "Top vehicles by spend"}
              </h2>
              <ol className="mt-4 grid gap-3">
                {perVehicle.slice(0, 10).map((v) => {
                  const info = v.vehicleId ? unit.get(v.vehicleId) : undefined;
                  return (
                    <li key={v.vehicleId ?? "none"} className="grid gap-1">
                      <div className="flex items-baseline justify-between gap-3 text-sm">
                        {info ? (
                          <Link href={`/fleet/${info.id}`} className="font-semibold underline-offset-4 hover:underline">
                            Unit {info.unit_number} <span className="font-normal text-muted-foreground">· {info.make} {info.model}</span>
                          </Link>
                        ) : (
                          <span className="font-semibold">Not linked to a vehicle</span>
                        )}
                        <span className="font-semibold tabular-nums">{formatCents(v.total)}</span>
                      </div>
                      <div className="h-2 rounded-full bg-muted" aria-hidden>
                        <div className="h-2 rounded-full bg-[var(--series-1)]" style={{ width: `${Math.max(2, percent(v.total, maxVehicle))}%` }} />
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Labor {formatCents(v.labor)} · Parts {formatCents(v.parts)} · {v.count} {v.count === 1 ? "item" : "items"}
                        {v.outstanding ? ` · ${formatCents(v.outstanding)} unpaid` : ""}
                      </p>
                    </li>
                  );
                })}
              </ol>
              {perVehicle.length > 10 ? <p className="mt-3 text-sm text-muted-foreground">Showing the top 10 of {perVehicle.length}. The CSV has every vehicle.</p> : null}
            </section>
          </div>
        </>
      )}
    </div>
  );
}

function Tile({ label, value, note, href }: { label: string; value: string; note: string; href?: string }) {
  return (
    <div className="rounded-2xl border bg-card p-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-2xl font-extrabold tabular-nums">{value}</dd>
      <dd className="text-sm text-muted-foreground">
        {href ? (
          <Link href={href} className="text-primary underline-offset-4 hover:underline">
            {note}
          </Link>
        ) : (
          note
        )}
      </dd>
    </div>
  );
}
