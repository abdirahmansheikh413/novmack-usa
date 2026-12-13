import type { Metadata } from "next";
import Link from "next/link";
import { getSessionUser } from "@/lib/auth/session";
import { ResetPasswordForm } from "@/components/auth/auth-forms";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function ResetPasswordPage() {
  const user = await getSessionUser();
  if (!user) {
    return (
      <>
        <h1 className="text-3xl font-extrabold">Link expired</h1>
        <p className="mt-3 text-muted-foreground">Password reset links work once and expire after an hour.</p>
        <Link href="/forgot-password" className="mt-6 inline-block font-medium text-primary hover:underline">
          Request a new link
        </Link>
      </>
    );
  }
  return (
    <>
      <h1 className="text-3xl font-extrabold">Choose a new password</h1>
      <p className="mt-2 mb-8 text-muted-foreground">For {user.email}</p>
      <ResetPasswordForm />
    </>
  );
}
