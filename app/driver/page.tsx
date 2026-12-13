import type { Metadata } from "next";
import { Smartphone } from "lucide-react";
import { requireMembership } from "@/lib/auth/guards";
import { Wordmark } from "@/components/brand/wordmark";

export const metadata: Metadata = { title: "Driver portal" };

export default async function DriverHome() {
  const { membership } = await requireMembership();
  return (
    <div className="min-h-dvh bg-muted">
      <header className="bg-navy-950 px-4 py-3 text-white">
        <Wordmark inverted href="/driver" />
      </header>
      <main className="mx-auto grid max-w-md place-items-center px-4 py-16 text-center">
        <Smartphone className="size-10 text-primary" aria-hidden />
        <h1 className="mt-4 text-2xl font-extrabold">Driver portal</h1>
        <p className="mt-2 text-muted-foreground">
          {membership.organizationName}. The mobile driver portal — your truck, mileage, issue reports and receipts — arrives in Milestone 3.
        </p>
        <form action="/auth/signout" method="post" className="mt-8">
          <button className="min-h-11 rounded-lg border px-5 font-medium">Sign out</button>
        </form>
      </main>
    </div>
  );
}
