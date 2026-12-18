import type { Metadata } from "next";
import Link from "next/link";
import { RegisterForm } from "@/components/auth/auth-forms";

export const metadata: Metadata = { title: "Create account" };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ invite?: string }> }) {
  const { invite } = await searchParams;
  const token = invite && /^[A-Za-z0-9_-]{43}$/.test(invite) ? invite : undefined;
  return (
    <>
      <h1 className="text-3xl font-extrabold">Create your account</h1>
      <p className="mt-2 mb-8 text-muted-foreground">
        {token ? "Create an account to accept your invitation." : "Set up Abdirahman for your company."} Already registered?{" "}
        <Link href={token ? `/login?next=/invite/${token}` : "/login"} className="font-medium text-primary hover:underline">
          Log in
        </Link>
      </p>
      <RegisterForm invite={token} />
    </>
  );
}
