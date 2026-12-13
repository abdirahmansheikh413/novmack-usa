import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/guards";
import { getMembership } from "@/lib/auth/session";
import { Wordmark } from "@/components/brand/wordmark";
import { ThemeToggle } from "@/components/theme-toggle";
import { OnboardingForm } from "./onboarding-form";

export const metadata: Metadata = { title: "Set up your company" };

export default async function OnboardingPage() {
  const user = await requireUser();
  if (await getMembership()) redirect("/overview");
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
        <p className="font-semibold text-primary">Step 1 of 1</p>
        <h1 className="mt-1 text-3xl font-extrabold sm:text-4xl">Set up your company</h1>
        <p className="mt-3 mb-8 text-muted-foreground">You&apos;ll be the owner of this organization. You can invite managers, drivers and accountants next.</p>
        <div className="rounded-2xl border bg-card p-5 sm:p-8">
          <OnboardingForm defaults={{ contactName: user.fullName ?? "", contactEmail: user.email }} />
        </div>
      </main>
    </div>
  );
}
