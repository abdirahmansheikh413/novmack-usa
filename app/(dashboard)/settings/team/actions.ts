"use server";

import { DEMO_OFF, isDemoOrg } from "@/lib/demo";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireCapability } from "@/lib/auth/guards";
import { inviteSchema } from "@/lib/validation/fleet";
import { formToObject, invalid, type FormState } from "@/lib/forms";
import { createInvitation, INVITE_ERRORS } from "@/lib/services/invitations";
import { allow } from "@/lib/services/rate-limit";

export type InviteState = FormState & { link?: string };

export async function createInvite(_prev: InviteState, fd: FormData): Promise<InviteState> {
  const { user, membership } = await requireCapability("members.manage");
  const values = formToObject(fd);
  const parsed = inviteSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  if (isDemoOrg(membership.organizationId)) return { ok: false, message: DEMO_OFF.invite, values };
  if (!(await allow(`invite:${user.id}`, 30, 3600))) return { ok: false, message: "Too many invitations in the last hour. Try again later.", values };

  const result = await createInvitation(membership.organizationId, user.id, parsed.data.email, parsed.data.role);
  if (!result.ok) return { ok: false, fieldErrors: { email: [INVITE_ERRORS[result.reason]] }, values };
  revalidatePath("/settings/team");
  return { ok: true, message: `Invitation created for ${parsed.data.email}.`, link: result.link };
}

const id = z.uuid();
const role = z.enum(["owner", "manager", "driver", "accountant"]);

export async function revokeInvite(inviteId: string) {
  const { membership } = await requireCapability("members.manage");
  const supabase = await createClient();
  await supabase
    .from("organization_invitations")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", id.parse(inviteId))
    .eq("organization_id", membership.organizationId)
    .is("accepted_at", null);
  revalidatePath("/settings/team");
}

export async function changeRole(membershipId: string, newRole: string): Promise<{ error?: string }> {
  const { membership } = await requireCapability("members.manage");
  const supabase = await createClient();
  const { error } = await supabase
    .from("organization_memberships")
    .update({ role: role.parse(newRole) })
    .eq("id", id.parse(membershipId))
    .eq("organization_id", membership.organizationId);
  revalidatePath("/settings/team");
  return error ? { error: error.message.includes("owner") ? "Your organization needs at least one owner." : "Couldn't change the role." } : {};
}

export async function removeMember(membershipId: string): Promise<{ error?: string }> {
  const { membership } = await requireCapability("members.manage");
  const supabase = await createClient();
  const { error } = await supabase
    .from("organization_memberships")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", id.parse(membershipId))
    .eq("organization_id", membership.organizationId);
  revalidatePath("/settings/team");
  return error ? { error: error.message.includes("owner") ? "Your organization needs at least one owner." : "Couldn't remove this member." } : {};
}
