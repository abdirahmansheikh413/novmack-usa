import "server-only";
import { can, type Capability } from "./permissions";
import { getMembership, getSessionUser } from "./session";
import { demoEnabled, isDemoOrg } from "@/lib/demo";

/**
 * For route handlers (CSV downloads): returns the membership, or null when the caller isn't a
 * verified member with the capability. Callers answer null with 404 so nothing is revealed.
 */
export async function routeMembership(capability: Capability) {
  const user = await getSessionUser();
  if (!user?.emailVerified) return null;
  const membership = await getMembership();
  if (!membership || !can(membership.role, capability)) return null;
  if (isDemoOrg(membership.organizationId) && !demoEnabled()) return null;
  return membership;
}
