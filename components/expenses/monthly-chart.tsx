"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from "recharts";
import { CATEGORY_COLOR, CATEGORY_LABELS, type ExpenseCategory } from "@/lib/invoices";
import { formatCents } from "@/lib/money";
import type { MonthPoint } from "@/lib/expenses";

/** Compact axis money: $0, $800, $12k, $1.2M. */
function axisMoney(cents: number) {
  const d = cents / 100;
  if (d >= 1_000_000) return `$${(d / 1_000_000).toFixed(d >= 10_000_000 ? 0 : 1)}M`;
  if (d >= 1_000) return `$${(d / 1_000).toFixed(d >= 10_000 ? 0 : 1)}k`;
  return `$${Math.round(d)}`;
}

function TooltipBox({ active, payload, label, categories }: TooltipContentProps<number, string> & { categories: ExpenseCategory[] }) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload as MonthPoint;
  return (
    <div className="min-w-44 rounded-lg border bg-popover px-3 py-2 text-sm text-popover-foreground shadow-md">
      <p className="mb-1 font-semibold">{label}</p>
      <ul className="grid gap-0.5">
        {[...categories].reverse().map((c) =>
          point[c] ? (
            <li key={c} className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm" style={{ background: CATEGORY_COLOR[c] }} aria-hidden />
                {CATEGORY_LABELS[c]}
              </span>
              <span className="tabular-nums">{formatCents(point[c])}</span>
            </li>
          ) : null,
        )}
      </ul>
      <p className="mt-1 flex justify-between gap-4 border-t pt-1 font-semibold">
        <span>Total</span>
        <span className="tabular-nums">{formatCents(point.total)}</span>
      </p>
    </div>
  );
}

/**
 * Monthly spend stacked by category. Colors follow the category (never its rank); a legend names
 * every color, the tooltip gives exact amounts, and the page shows the same numbers as a table.
 */
export function MonthlyChart({ data, categories, label }: { data: MonthPoint[]; categories: ExpenseCategory[]; label: string }) {
  const top = categories[categories.length - 1];
  return (
    <figure className="grid gap-3">
      <div className="h-72 w-full" role="img" aria-label={label}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barCategoryGap="28%">
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: "var(--border)" }} tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} interval="preserveStartEnd" minTickGap={8} />
            <YAxis tickFormatter={axisMoney} tickLine={false} axisLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} width={56} allowDecimals={false} />
            <Tooltip cursor={{ fill: "var(--muted)", opacity: 0.6 }} content={(p) => <TooltipBox {...(p as TooltipContentProps<number, string>)} categories={categories} />} />
            {categories.map((c) => (
              <Bar
                key={c}
                dataKey={c}
                name={CATEGORY_LABELS[c]}
                stackId="spend"
                fill={CATEGORY_COLOR[c]}
                stroke="var(--card)"
                strokeWidth={2}
                radius={c === top ? [4, 4, 0, 0] : 0}
                maxBarSize={44}
                isAnimationActive={false}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      {categories.length > 1 ? (
        <figcaption>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground" aria-label="Legend">
            {categories.map((c) => (
              <li key={c} className="flex items-center gap-1.5">
                <span className="size-3 rounded-sm" style={{ background: CATEGORY_COLOR[c] }} aria-hidden />
                {CATEGORY_LABELS[c]}
              </li>
            ))}
          </ul>
        </figcaption>
      ) : null}
    </figure>
  );
}
