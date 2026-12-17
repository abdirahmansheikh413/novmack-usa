import "server-only";
import { redirect } from "next/navigation";
import { can, type Capability } from "./permissions";
import { getMembership, getSessionUser } from "./session";
import { demoEnabled, isDemoOrg } from "@/lib/demo";

/** Signed-in and verified, else redirect. Use at the top of protected pages and every Server Action. */
export async function requireUser() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!user.emailVerified) redirect("/verify-email");
  return user;
}

/** Signed in and a member of an organization; sends new users to onboarding. */
export async function requireMembership() {
  const user = await requireUser();
  const membership = await getMembership();
  if (!membership) redirect("/onboarding");
  // Demo sessions stop working as soon as demo mode is switched off.
  if (isDemoOrg(membership.organizationId) && !demoEnabled()) redirect("/try?closed=1");
  return { user, membership };
}

/**
 * Sends users whose role lacks the capability to /no-access (pages and Server Actions alike).
 * A redirect, not a thrown error, because production builds hide error details from error.tsx.
 * RLS enforces the same rule in the database.
 */
export async function requireCapability(capability: Capability) {
  const ctx = await requireMembership();
  if (!can(ctx.membership.role, capability)) redirect("/no-access");
  return ctx;
}
