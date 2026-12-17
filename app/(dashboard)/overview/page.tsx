import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireMembership } from "@/lib/auth/guards";
import { AccountantHome } from "@/components/overview/accountant-home";
import { ManagerHome } from "@/components/overview/manager-home";
import { OwnerHome, type HomeParams } from "@/components/overview/owner-home";

export const metadata: Metadata = { title: "Overview" };

function requestTime() {
  return Date.now();
}

/**
 * Each role gets a home page built around its own job. These are different views only: what a role
 * may see or change is still decided by lib/auth/permissions.ts and by row-level security.
 */
export default async function OverviewPage({ searchParams }: { searchParams: Promise<HomeParams> }) {
  const { user, membership } = await requireMembership();
  switch (membership.role) {
    case "driver":
      redirect("/driver");
    case "owner":
      return <OwnerHome user={user} membership={membership} params={await searchParams} now={requestTime()} />;
    case "manager":
      return <ManagerHome user={user} membership={membership} />;
    case "accountant":
      return <AccountantHome user={user} membership={membership} />;
  }
}
