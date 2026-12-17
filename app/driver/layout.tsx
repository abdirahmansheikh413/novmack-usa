import Link from "next/link";
import { Wordmark } from "@/components/brand/wordmark";
import { ThemeToggle } from "@/components/theme-toggle";
import { requireMembership } from "@/lib/auth/guards";
import { DemoBanner } from "@/components/demo-banner";
import { isDemoOrg } from "@/lib/demo";
import { ConnectionBanner } from "@/components/pwa/connection-banner";
import { OutboxRunner } from "@/components/pwa/outbox";
import { SignOutButton } from "@/components/pwa/sign-out-button";

/** Phone-first shell for drivers. Each page checks the session itself; this one also sends saved items. */
export default async function DriverLayout({ children }: { children: React.ReactNode }) {
  const { user, membership } = await requireMembership();
  return (
    <div className="min-h-dvh bg-muted">
      {isDemoOrg(membership.organizationId) && <DemoBanner />}
      <header className="sticky top-0 z-10 flex items-center justify-between bg-navy-950 px-4 py-2 text-white">
        <Wordmark inverted href="/driver" />
        <div className="flex items-center gap-1">
          <ThemeToggle className="text-white hover:bg-white/10 hover:text-white" />
          <Link href="/settings" className="inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium text-white/80 hover:text-white">
            Profile
          </Link>
          <SignOutButton className="min-h-11 rounded-md px-3 text-sm font-medium text-white/80 hover:text-white" />
        </div>
      </header>
      <ConnectionBanner />
      <OutboxRunner userId={user.id} />
      <main className="mx-auto grid max-w-md gap-5 px-4 py-6">{children}</main>
    </div>
  );
}
