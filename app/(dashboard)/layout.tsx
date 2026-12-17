import { cookies } from "next/headers";
import { requireMembership } from "@/lib/auth/guards";
import { can, ROLE_LABELS } from "@/lib/auth/permissions";
import { DASHBOARD_NAV } from "@/lib/navigation";
import { orderNav } from "@/lib/role-home";
import { MobileNav, Sidebar } from "@/components/dashboard/sidebar";
import { UserMenu } from "@/components/dashboard/user-menu";
import { ThemeToggle } from "@/components/theme-toggle";
import { DemoBanner } from "@/components/demo-banner";
import { isDemoOrg } from "@/lib/demo";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, membership } = await requireMembership();
  // Navigation adapts to the role. Hiding links is convenience only; pages and RLS enforce access.
  const collapsed = (await cookies()).get("nm.sidebar")?.value === "collapsed";
  // Each role's main tools come first (lib/role-home.ts).
  const items = orderNav(DASHBOARD_NAV.filter((n) => !n.capability || can(membership.role, n.capability)), membership.role).map(({ href, label, milestone }) => ({ href, label, milestone }));
  return (
    <div className="flex min-h-dvh bg-muted/50">
      <Sidebar items={items} orgName={membership.organizationName} initialCollapsed={collapsed} />
      <div className="flex min-w-0 flex-1 flex-col">
        {isDemoOrg(membership.organizationId) && <DemoBanner />}
        <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b bg-background/95 px-3 backdrop-blur sm:px-6">
          <MobileNav items={items} orgName={membership.organizationName} />
          <p className="truncate font-semibold lg:hidden">{membership.organizationName}</p>
          <div className="ml-auto flex items-center gap-1">
            <ThemeToggle />
            <UserMenu name={user.fullName ?? user.email} email={user.email} roleLabel={ROLE_LABELS[membership.role]} />
          </div>
        </header>
        <main id="main" className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
