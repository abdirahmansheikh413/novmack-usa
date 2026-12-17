import { createClient } from "@/lib/supabase/server";
import type { Membership, SessionUser } from "@/lib/auth/session";
import { percent, resolveRange } from "@/lib/expenses";
import { formatCents } from "@/lib/money";
import { todayISO } from "@/lib/maintenance";
import { compareText, dueBucket, HOME_PURPOSE, monthWindow } from "@/lib/role-home";
import { loadRollup } from "@/lib/services/invoices";
import { loadActivity, loadFleet, loadMaintenanceDue, loadOpenRepairs, loadUnpaid } from "@/lib/services/overview";
import { summarize } from "@/lib/expenses";
import { ActivityFeed } from "./activity-feed";
import { ApprovalQueue } from "./approval-queue";
import { FleetStatus } from "./fleet-status";
import { GettingStarted } from "./getting-started";
import { HomeHeader } from "./home-header";
import { MaintenanceDue } from "./maintenance-due";
import { RepairList } from "./repair-list";
import { SpendingPanel } from "./spending-panel";
import { StatTiles } from "./stat-tiles";
import { TopVehicles } from "./top-vehicles";

export type HomeParams = { range?: string; from?: string; to?: string; vehicle?: string };

/** Owner: how the business is doing, and the decisions waiting on them. */
export async function OwnerHome({ user, membership, params, now }: { user: SessionUser; membership: Membership; params: HomeParams; now: number }) {
  const org = membership.organizationId;
  const supabase = await createClient();
  const today = todayISO();
  const range = resolveRange(params, today, "6m");
  const vehicle = /^[0-9a-f-]{36}$/.test(params.vehicle ?? "") ? params.vehicle : undefined;
  const w = monthWindow(today);

  const fleet = await loadFleet(supabase, org);
  const [repairs, spendRows, monthNow, monthBefore, unpaid, activity, maintenance, { count: drivers }, { count: members }, { count: managers }] = await Promise.all([
    loadOpenRepairs(supabase, org),
    loadRollup(supabase, org, range.from, range.to, vehicle),
    loadRollup(supabase, org, w.thisFrom, w.thisTo),
    loadRollup(supabase, org, w.lastFrom, w.lastSameDay),
    loadUnpaid(supabase, org),
    loadActivity(supabase, org, fleet),
    loadMaintenanceDue(supabase, org, fleet),
    supabase.from("drivers").select("id", { count: "exact", head: true }).eq("organization_id", org).is("archived_at", null),
    supabase.from("organization_memberships").select("id", { count: "exact", head: true }).eq("organization_id", org).is("revoked_at", null),
    supabase.from("organization_memberships").select("id", { count: "exact", head: true }).eq("organization_id", org).eq("role", "manager").is("revoked_at", null),
  ]);
  const schedules = maintenance.scheduleCount;
  // With no fleet manager, the owner runs the day-to-day too, so they also get the manager's to-do lists.
  const runsDayToDay = (managers ?? 0) === 0;

  const unitById = new Map(fleet.map((v) => [v.id, v.unit_number]));
  const working = fleet.filter((v) => v.status === "active").length;
  const approvals = repairs.filter((r) => r.status === "awaiting_approval");
  const spentNow = summarize(monthNow).total;
  const owed = unpaid.reduce((s, i) => s + i.total_cents, 0);
  const overdue = unpaid.filter((i) => dueBucket(i.due_on, today) === "overdue");

  return (
    <div className="mx-auto grid max-w-6xl gap-6">
      <HomeHeader orgName={membership.organizationName} role="owner" fullName={user.fullName} purpose={HOME_PURPOSE.owner} />
      <StatTiles
        tiles={[
          { label: "Fleet availability", value: fleet.length ? `${percent(working, fleet.length)}%` : "–", href: "/fleet", note: `${working} of ${fleet.length} vehicles working` },
          {
            label: "Waiting for approval",
            value: approvals.length,
            href: "/repairs?view=approval",
            note: approvals.length ? `${formatCents(approvals.reduce((s, r) => s + (r.estimated_cost_cents ?? 0), 0))} estimated` : "Nothing to decide",
            attention: approvals.length > 0,
          },
          { label: "Spent this month", value: formatCents(spentNow), href: "/expenses", note: compareText(spentNow, summarize(monthBefore).total) },
          { label: "Owed to shops", value: formatCents(owed), href: "/invoices?status=unpaid", note: overdue.length ? `${overdue.length} overdue` : "Nothing overdue", attention: overdue.length > 0 },
        ]}
      />
      <GettingStarted
        steps={[
          { done: true, title: "Create your organization", body: `${membership.organizationName} is set up.` },
          { done: fleet.length > 0, title: "Add your vehicles", body: fleet.length ? `${fleet.length} added.` : "Add trucks, trailers and vans.", href: "/fleet/new" },
          { done: (drivers ?? 0) > 0, title: "Add your drivers", body: drivers ? `${drivers} added.` : "Add drivers and assign them vehicles.", href: "/drivers/new" },
          { done: (members ?? 0) > 1, title: "Invite your team", body: (members ?? 0) > 1 ? `${members} people have access.` : "Invite managers, drivers and accountants.", href: "/settings/team" },
          { done: schedules > 0, title: "Set up maintenance schedules", body: schedules ? `${schedules} schedules.` : "Add oil changes and inspections from each vehicle's Maintenance tab.", href: "/maintenance" },
        ]}
      />
      <ApprovalQueue items={approvals} unitById={unitById} />
      {runsDayToDay ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <RepairList id="new-reports" title="New reports to review" href="/repairs?view=new" items={repairs.filter((r) => r.status === "reported")} unitById={unitById} empty="No new reports from drivers." />
          <MaintenanceDue items={maintenance.items} scheduleCount={schedules} unitById={unitById} />
        </div>
      ) : null}
      <SpendingPanel rows={spendRows} range={range} vehicle={vehicle} vehicles={fleet.map((v) => ({ id: v.id, unit_number: v.unit_number }))} />
      <div className="grid gap-6 lg:grid-cols-2">
        <TopVehicles rows={spendRows} range={range} unitById={unitById} />
        <FleetStatus fleet={fleet} />
      </div>
      <ActivityFeed items={activity} now={now} />
    </div>
  );
}
