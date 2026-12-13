import type { Metadata } from "next";
import Link from "next/link";
import { MailCheck } from "lucide-react";
import { ResendVerificationForm } from "@/components/auth/auth-forms";

export const metadata: Metadata = { title: "Verify your email" };

export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<{ sent?: string }> }) {
  const { sent } = await searchParams;
  return (
    <>
      <div className="mb-6 grid size-12 place-items-center rounded-xl bg-primary/12 text-primary">
        <MailCheck className="size-6" aria-hidden />
      </div>
      <h1 className="text-3xl font-extrabold">{sent ? "Check your inbox" : "Verify your email"}</h1>
      <p className="mt-3 text-muted-foreground">
        {sent
          ? "We sent a verification link to the address you used. Open it on any device to activate your account, then set up your company."
          : "Your email address isn't verified yet. Open the link we sent you, or request a new one below."}
      </p>
      <div className="mt-8 rounded-xl border bg-card p-5">
        <h2 className="mb-4 font-bold">Didn&apos;t get it?</h2>
        <ResendVerificationForm />
      </div>
      <p className="mt-6 text-sm text-muted-foreground">
        Already verified?{" "}
        <Link href="/login" className="font-medium text-primary hover:underline">
          Log in
        </Link>
      </p>
    </>
  );
}
