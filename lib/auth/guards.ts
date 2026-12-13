import "server-only";
import { redirect } from "next/navigation";
import { can, type Capability } from "./permissions";
import { getMembership, getSessionUser } from "./session";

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
  return { user, membership };
}

export class ForbiddenError extends Error {
  constructor(capability: Capability) {
    super(`Missing permission: ${capability}`);
    this.name = "ForbiddenError";
  }
}

/** Throws if the user's role lacks the capability. RLS enforces the same rule in the database. */
export async function requireCapability(capability: Capability) {
  const ctx = await requireMembership();
  if (!can(ctx.membership.role, capability)) throw new ForbiddenError(capability);
  return ctx;
}
