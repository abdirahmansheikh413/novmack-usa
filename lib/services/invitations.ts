import "server-only";
import { createClient } from "@/lib/supabase/server";
import { newInviteToken } from "@/lib/tokens";
import { publicEnv } from "@/lib/env";
import type { Role } from "@/lib/auth/permissions";

export type InviteResult = { ok: true; link: string } | { ok: false; reason: "member" | "pending" | "error" };

/** Creates an invitation as the signed-in user (RLS: owners only) and returns the one-time link. */
export async function createInvitation(organizationId: string, invitedBy: string, email: string, role: Exclude<Role, "owner">): Promise<InviteResult> {
  const supabase = await createClient();
  const { data: existing } = await supabase.from("profiles").select("id").eq("email", email).maybeSingle();
  if (existing) {
    const { data: m } = await supabase
      .from("organization_memberships")
      .select("id")
      .eq("organization_id", organizationId)
      .eq("user_id", existing.id)
      .is("revoked_at", null)
      .maybeSingle();
    if (m) return { ok: false, reason: "member" };
  }
  const { token, hashHex } = newInviteToken();
  const { error } = await supabase.from("organization_invitations").insert({ organization_id: organizationId, email, role, token_hash: hashHex, invited_by: invitedBy });
  if (error) {
    if (error.code === "23505") return { ok: false, reason: "pending" };
    console.error("invite insert failed", error.code, error.message);
    return { ok: false, reason: "error" };
  }
  return { ok: true, link: `${publicEnv.NEXT_PUBLIC_SITE_URL}/invite/${token}` };
}

export const INVITE_ERRORS = {
  member: "This person is already on your team.",
  pending: "There's already an open invitation for this email. Revoke it in Settings → Team to send a new one.",
  error: "We couldn't create the invitation. Please try again.",
} as const;
