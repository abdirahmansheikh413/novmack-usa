import Link from "next/link";
import { Download, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import type { Membership, SessionUser } from "@/lib/auth/session";
import { summarize } from "@/lib/expenses";
import { formatCents } from "@/lib/money";
import { todayISO } from "@/lib/maintenance";
import { compareText, HOME_PURPOSE, invoicesToChase, monthWindow } from "@/lib/role-home";
import { loadRollup } from "@/lib/services/invoices";
import { loadFleet, loadToReview, loadUnpaid } from "@/lib/services/overview";
import { HomeHeader } from "./home-header";
import { MoneyList } from "./money-list";
import { MonthCompare } from "./month-compare";
import { StatTiles } from "./stat-tiles";

/** Accountant: money to handle. No fleet status or maintenance here; that's not their job. */
export async function AccountantHome({ user, membership }: { user: SessionUser; membership: Membership }) {
  const org = membership.organizationId;
  const supabase = await createClient();
  const today = todayISO();
  const w = monthWindow(today);
  const [fleet, toReview, unpaid, monthNow, monthBefore, lastMonth] = await Promise.all([
    loadFleet(supabase, org),
    loadToReview(supabase, org),
    loadUnpaid(supabase, org),
    loadRollup(supabase, org, w.thisFrom, w.thisTo),
    loadRollup(supabase, org, w.lastFrom, w.lastSameDay),
    loadRollup(supabase, org, w.lastFrom, w.lastTo),
  ]);

  const unitById = new Map(fleet.map((v) => [v.id, v.unit_number]));
  const chase = invoicesToChase(unpaid, today);
  const overdue = chase.filter((i) => i.bucket === "overdue");
  const soon = chase.filter((i) => i.bucket === "soon");
  const sum = (rows: { total_cents: number }[]) => rows.reduce((s, r) => s + r.total_cents, 0);
  const spentNow = summarize(monthNow).total;

  return (
    <div className="mx-auto grid max-w-6xl gap-6">
      <HomeHeader
        orgName={membership.organizationName}
        role="accountant"
        fullName={user.fullName}
        purpose={HOME_PURPOSE.accountant}
        actions={
          <>
            <Button asChild size="lg" className="h-11">
              <Link href="/invoices/new">
                <Plus aria-hidden /> Add invoice
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="h-11">
              <a href="/api/invoices/export?status=unpaid" download>
                <Download aria-hidden /> Export unpaid (CSV)
              </a>
            </Button>
          </>
        }
      />
      <StatTiles
        tiles={[
          { label: "Receipts to review", value: toReview.length, href: "/invoices?review=1", note: toReview.length ? formatCents(sum(toReview)) : "All reviewed", attention: toReview.length > 0 },
          { label: "Overdue invoices", value: overdue.length, href: "/invoices?status=unpaid", note: overdue.length ? formatCents(sum(overdue)) : "Nothing overdue", attention: overdue.length > 0 },
          { label: "Due in 14 days", value: formatCents(sum(soon)), href: "/invoices?status=unpaid", note: `${soon.length} ${soon.length === 1 ? "invoice" : "invoices"}` },
          { label: "Spent this month", value: formatCents(spentNow), href: "/expenses", note: compareText(spentNow, summarize(monthBefore).total) },
        ]}
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <MoneyList id="to-review" title="Receipts to review" href="/invoices?review=1" items={toReview} today={today} unitById={unitById} show="date" empty="Every receipt has been reviewed." />
        <MoneyList id="to-pay" title="Invoices to pay" href="/invoices?status=unpaid" items={chase} today={today} unitById={unitById} show="due" empty="Nothing overdue or due in the next 14 days." />
      </div>
      <MonthCompare thisMonth={monthNow} lastSamePeriod={monthBefore} lastMonthTotal={summarize(lastMonth).total} through={w.thisTo} lastThrough={w.lastSameDay} />
    </div>
  );
}
