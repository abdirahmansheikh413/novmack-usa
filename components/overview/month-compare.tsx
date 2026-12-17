import { CATEGORY_LABELS, EXPENSE_CATEGORIES } from "@/lib/invoices";
import { formatCents } from "@/lib/money";
import { categoryTotals, compareText } from "@/lib/role-home";
import { shortDate } from "@/lib/invoices";
import type { RollupRow } from "@/lib/expenses";
import { Panel } from "./panel";

/**
 * This month so far against the same days of last month, by category, so the comparison is fair
 * early in the month. Last month's full total is shown underneath for context.
 */
export function MonthCompare({ thisMonth, lastSamePeriod, lastMonthTotal, through, lastThrough }: { thisMonth: RollupRow[]; lastSamePeriod: RollupRow[]; lastMonthTotal: number; through: string; lastThrough: string }) {
  const now = categoryTotals(thisMonth);
  const before = categoryTotals(lastSamePeriod);
  const rows = EXPENSE_CATEGORIES.filter((c) => (now[c] ?? 0) > 0 || (before[c] ?? 0) > 0);
  const totalNow = Object.values(now).reduce((s, n) => s + (n ?? 0), 0);
  const totalBefore = Object.values(before).reduce((s, n) => s + (n ?? 0), 0);
  return (
    <Panel id="month-compare" title="This month by category" href="/expenses">
      <p className="mt-1 text-sm text-muted-foreground">
        To {shortDate(through)}, against last month to {shortDate(lastThrough)}. {compareText(totalNow, totalBefore)}.
      </p>
      <table className="mt-4 w-full text-sm">
        <caption className="sr-only">Spending this month so far and in the same days of last month, by category</caption>
        <thead>
          <tr className="border-b text-left text-muted-foreground">
            <th scope="col" className="py-2 font-medium">
              Category
            </th>
            <th scope="col" className="py-2 text-right font-medium">
              This month
            </th>
            <th scope="col" className="py-2 text-right font-medium">
              Last month
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.length ? (
            rows.map((c) => (
              <tr key={c} className="border-b last:border-0">
                <th scope="row" className="py-2 text-left font-normal">
                  {CATEGORY_LABELS[c]}
                </th>
                <td className="py-2 text-right tabular-nums">{formatCents(now[c] ?? 0)}</td>
                <td className="py-2 text-right tabular-nums text-muted-foreground">{formatCents(before[c] ?? 0)}</td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={3} className="py-3 text-muted-foreground">
                No invoices or receipts in either period.
              </td>
            </tr>
          )}
        </tbody>
        <tfoot>
          <tr className="border-t font-semibold">
            <th scope="row" className="py-2 text-left">
              Total
            </th>
            <td className="py-2 text-right tabular-nums">{formatCents(totalNow)}</td>
            <td className="py-2 text-right tabular-nums">{formatCents(totalBefore)}</td>
          </tr>
        </tfoot>
      </table>
      <p className="mt-3 text-sm text-muted-foreground">Last month in total: {formatCents(lastMonthTotal)}</p>
    </Panel>
  );
}
