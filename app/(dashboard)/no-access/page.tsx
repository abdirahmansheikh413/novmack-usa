import type { Metadata } from "next";
import Link from "next/link";
import { Lock } from "lucide-react";
import { requireMembership } from "@/lib/auth/guards";
import { homeFor, ROLE_LABELS } from "@/lib/auth/permissions";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "No access", robots: { index: false } };

export default async function NoAccessPage() {
  const { membership } = await requireMembership();
  return (
    <div className="mx-auto grid max-w-lg place-items-center py-16 text-center">
      <div className="grid size-14 place-items-center rounded-2xl bg-muted text-muted-foreground">
        <Lock className="size-7" aria-hidden />
      </div>
      <h1 className="mt-5 text-2xl font-extrabold">You don&apos;t have access to that page</h1>
      <p className="mt-2 text-muted-foreground">
        Your role is {ROLE_LABELS[membership.role]}. Ask your organization&apos;s owner if you need more access.
      </p>
      <Link href={homeFor(membership.role)} className={buttonVariants({ size: "lg", className: "mt-6 h-11 px-5" })}>
        Go to your home page
      </Link>
    </div>
  );
}
