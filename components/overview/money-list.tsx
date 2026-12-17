import Link from "next/link";
import { dueLabel, shortDate } from "@/lib/invoices";
import { formatCents } from "@/lib/money";
import type { MoneyRow } from "@/lib/services/overview";
import { cn } from "@/lib/utils";
import { Empty, Panel } from "./panel";

/**
 * A short list of invoices or receipts for the accountant. `show` picks the right-hand detail:
 * when it's due (unpaid invoices) or when it was bought (receipts to review).
 */
export function MoneyList({
  id,
  title,
  href,
  items,
  today,
  unitById,
  show,
  empty,
  limit = 6,
}: {
  id: string;
  title: string;
  href: string;
  items: MoneyRow[];
  today: string;
  unitById: Map<string, string>;
  show: "due" | "date";
  empty: string;
  limit?: number;
}) {
  const total = items.reduce((s, i) => s + i.total_cents, 0);
  return (
    <Panel id={id} title={title} href={href} action={items.length ? <p className="text-sm text-muted-foreground">{items.length} · {formatCents(total)}</p> : null}>
      {items.length ? (
        <ul className="mt-4 grid gap-3">
          {items.slice(0, limit).map((i) => {
            const due = show === "due" ? dueLabel(i.status, i.due_on, today) : null;
            return (
              <li key={i.id}>
                <Link href={`/invoices/${i.id}`} className="flex items-center justify-between gap-3 text-sm hover:underline">
                  <span className="min-w-0 truncate">
                    <span className="font-medium">{i.vendor || "Unknown vendor"}</span>
                    {i.invoice_number ? ` · ${i.invoice_number}` : ""}
                    {i.vehicle_id && unitById.get(i.vehicle_id) ? ` · Unit ${unitById.get(i.vehicle_id)}` : ""}
                  </span>
                  <span className="flex shrink-0 items-center gap-3">
                    {show === "due" ? (
                      <span className={cn("text-xs font-semibold", due?.overdue ? "text-destructive" : "text-muted-foreground")}>{due?.text ?? "No due date"}</span>
                    ) : (
                      <span className="text-xs text-muted-foreground">{shortDate(i.invoice_date)}</span>
                    )}
                    <span className="font-semibold tabular-nums">{formatCents(i.total_cents)}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty>{empty}</Empty>
      )}
      {items.length > limit ? (
        <Link href={href} className="mt-4 inline-block text-sm text-primary hover:underline">
          See all {items.length}
        </Link>
      ) : null}
    </Panel>
  );
}
