import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/guards";
import { getMembership } from "@/lib/auth/session";
import { Wordmark } from "@/components/brand/wordmark";
import { ThemeToggle } from "@/components/theme-toggle";
import { OnboardingForm } from "./onboarding-form";
import { createClient } from "@/lib/supabase/server";
import { ROLE_LABELS } from "@/lib/auth/permissions";
import { AcceptButton } from "@/components/team/accept-button";
import { acceptById } from "@/app/invite/actions";

export const metadata: Metadata = { title: "Set up your company" };

export default async function OnboardingPage() {
  const user = await requireUser();
  if (await getMembership()) redirect("/overview");
  const supabase = await createClient();
  const { data: invitations } = await supabase.rpc("my_invitations");
  return (
    <div className="min-h-dvh bg-muted">
      <header className="flex items-center justify-between bg-navy-950 px-4 py-3 text-white sm:px-6">
        <Wordmark inverted href="/onboarding" />
        <div className="flex items-center gap-2">
          <ThemeToggle className="text-white hover:bg-white/10 hover:text-white" />
          <form action="/auth/signout" method="post">
            <button className="min-h-11 rounded-md px-3 text-sm font-medium text-white/80 hover:text-white">Sign out</button>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-4 py-10 sm:px-6 sm:py-14">
        {invitations?.length ? (
          <section aria-labelledby="invites" className="mb-10 grid gap-4">
            <h1 id="invites" className="text-3xl font-extrabold sm:text-4xl">
              You&apos;ve been invited
            </h1>
            {invitations.map((i) => (
              <div key={i.id} className="grid gap-4 rounded-2xl border border-primary/40 bg-card p-5 sm:flex sm:items-center sm:justify-between sm:p-6">
                <div>
                  <p className="text-lg font-bold">{i.organization_name}</p>
                  <p className="text-muted-foreground">as {ROLE_LABELS[i.role]}</p>
                </div>
                <AcceptButton action={acceptById.bind(null, i.id)} label={`Join ${i.organization_name}`} />
              </div>
            ))}
            <p className="text-sm text-muted-foreground">Not what you expected? You can set up your own company below instead.</p>
          </section>
        ) : null}
        <p className="font-semibold text-primary">{invitations?.length ? "Or start your own company" : "Step 1 of 1"}</p>
        <h2 className="mt-1 text-3xl font-extrabold sm:text-4xl">Set up your company</h2>
        <p className="mt-3 mb-8 text-muted-foreground">You&apos;ll be the owner of this organization. You can invite managers, drivers and accountants next.</p>
        <div className="rounded-2xl border bg-card p-5 sm:p-8">
          <OnboardingForm defaults={{ contactName: user.fullName ?? "", contactEmail: user.email }} />
        </div>
      </main>
    </div>
  );
}
