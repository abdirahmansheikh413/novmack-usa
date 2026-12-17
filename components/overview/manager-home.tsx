import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import type { Membership, SessionUser } from "@/lib/auth/session";
import { HOME_PURPOSE } from "@/lib/role-home";
import { loadFleet, loadMaintenanceDue, loadOpenRepairs } from "@/lib/services/overview";
import { ApprovalQueue } from "./approval-queue";
import { FleetGaps } from "./fleet-gaps";
import { FleetStatus } from "./fleet-status";
import { HomeHeader } from "./home-header";
import { MaintenanceDue } from "./maintenance-due";
import { RepairList } from "./repair-list";
import { StatTiles } from "./stat-tiles";

/** Manager: what needs doing today across the fleet. */
export async function ManagerHome({ user, membership }: { user: SessionUser; membership: Membership }) {
  const org = membership.organizationId;
  const supabase = await createClient();
  const fleet = await loadFleet(supabase, org);
  const [repairs, maintenance] = await Promise.all([loadOpenRepairs(supabase, org), loadMaintenanceDue(supabase, org, fleet)]);

  const unitById = new Map(fleet.map((v) => [v.id, v.unit_number]));
  const fresh = repairs.filter((r) => r.status === "reported");
  const working = repairs.filter((r) => r.status === "under_review" || r.status === "approved" || r.status === "in_progress");
  const approvals = repairs.filter((r) => r.status === "awaiting_approval");
  const overdue = maintenance.items.filter((m) => m.due.state === "overdue").length;
  const down = fleet.filter((v) => v.status === "out_of_service" || v.status === "under_repair").length;

  return (
    <div className="mx-auto grid max-w-6xl gap-6">
      <HomeHeader
        orgName={membership.organizationName}
        role="manager"
        fullName={user.fullName}
        purpose={HOME_PURPOSE.manager}
        actions={
          <Button asChild size="lg" className="h-11">
            <Link href="/repairs/new">
              <Plus aria-hidden /> New repair
            </Link>
          </Button>
        }
      />
      <StatTiles
        tiles={[
          { label: "New reports", value: fresh.length, href: "/repairs?view=new", note: "From drivers, not reviewed", attention: fresh.length > 0 },
          { label: "Being worked on", value: working.length, href: "/repairs?view=in_progress", note: "Reviewing, approved or in the shop" },
          { label: "Maintenance overdue", value: overdue, href: "/maintenance", note: `${maintenance.items.length - overdue} more due soon`, attention: overdue > 0 },
          { label: "Trucks not working", value: down, href: "/fleet", note: `${fleet.length - down} of ${fleet.length} available` },
        ]}
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <RepairList id="new-reports" title="New reports to review" href="/repairs?view=new" items={fresh} unitById={unitById} empty="No new reports from drivers." />
        <RepairList id="open-repairs" title="Open repairs" href="/repairs?view=in_progress" items={working} unitById={unitById} detail="shop" empty="No repairs being worked on." />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <MaintenanceDue items={maintenance.items} scheduleCount={maintenance.scheduleCount} unitById={unitById} />
        <FleetGaps fleet={fleet} />
      </div>
      <ApprovalQueue items={approvals} unitById={unitById} title="Waiting for approval" />
      <FleetStatus fleet={fleet} />
    </div>
  );
}
