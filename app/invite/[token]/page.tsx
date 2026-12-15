import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getMembership, getSessionUser } from "@/lib/auth/session";
import { ROLE_LABELS } from "@/lib/auth/permissions";
import { Wordmark } from "@/components/brand/wordmark";
import { AcceptButton } from "@/components/team/accept-button";
import { buttonVariants } from "@/components/ui/button";
import { acceptByToken } from "../actions";

export const metadata: Metadata = { title: "Invitation", robots: { index: false } };

const STATUS_COPY: Record<string, string> = {
  revoked: "This invitation was cancelled. Ask whoever invited you for a new link.",
  accepted: "This invitation has already been used.",
  expired: "This invitation has expired. Ask whoever invited you for a new link.",
};

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const supabase = await createClient();
  const valid = /^[A-Za-z0-9_-]{43}$/.test(token);
  const { data } = valid ? await supabase.rpc("invitation_preview", { p_token: token }) : { data: null };
  const invite = data?.[0];
  const user = await getSessionUser();
  const membership = user ? await getMembership() : null;

  let body: React.ReactNode;
  if (!invite) {
    body = <p className="text-muted-foreground">This invitation link isn&apos;t valid. Check that you copied the whole link.</p>;
  } else if (invite.status !== "open") {
    body = <p className="text-muted-foreground">{STATUS_COPY[invite.status]}</p>;
  } else if (!user) {
    body = (
      <div className="grid gap-3">
        <p className="text-muted-foreground">
          Create an account with <strong className="text-foreground">{invite.email}</strong>, or log in if you already have one.
        </p>
        <Link href={`/register?invite=${token}`} className={buttonVariants({ size: "lg", className: "h-11" })}>
          Create account
        </Link>
        <Link href={`/login?next=/invite/${token}`} className={buttonVariants({ size: "lg", variant: "outline", className: "h-11" })}>
          Log in
        </Link>
      </div>
    );
  } else if (membership) {
    body = (
      <p className="text-muted-foreground">
        You&apos;re already part of {membership.organizationName}. In Phase 1 each account belongs to one organization.
      </p>
    );
  } else if (user.email.toLowerCase() !== invite.email.toLowerCase()) {
    body = (
      <div className="grid gap-3">
        <p className="text-muted-foreground">
          This invitation is for <strong className="text-foreground">{invite.email}</strong>, but you&apos;re signed in as {user.email}.
        </p>
        <form action="/auth/signout" method="post">
          <button className={buttonVariants({ size: "lg", variant: "outline", className: "h-11 w-full" })}>Sign out and switch account</button>
        </form>
      </div>
    );
  } else {
    body = <AcceptButton action={acceptByToken.bind(null, token)} />;
  }

  return (
    <div className="grid min-h-dvh place-items-center bg-muted px-4 py-10">
      <main className="w-full max-w-md rounded-2xl border bg-card p-6 sm:p-8">
        <Wordmark />
        <h1 className="mt-6 text-2xl font-extrabold">
          {invite && invite.status === "open" ? `Join ${invite.organization_name}` : "Invitation"}
        </h1>
        {invite && invite.status === "open" ? (
          <p className="mt-1 mb-6 font-medium text-primary">as {ROLE_LABELS[invite.role]}</p>
        ) : (
          <div className="mb-4" />
        )}
        {body}
      </main>
    </div>
  );
}
