import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { Role } from "./permissions";

export type SessionUser = { id: string; email: string; emailVerified: boolean; fullName: string | null };
export type Membership = { organizationId: string; organizationName: string; role: Role };

/**
 * The signed-in user, verified with the Supabase Auth server (not just the cookie).
 * `cache` dedupes calls within one request.
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  const { data: profile } = await supabase.from("profiles").select("full_name").eq("id", data.user.id).maybeSingle();
  return {
    id: data.user.id,
    email: data.user.email ?? "",
    emailVerified: Boolean(data.user.email_confirmed_at),
    fullName: profile?.full_name ?? null,
  };
});

/** The user's active organization and role, read through RLS. Null if they have none yet. */
export const getMembership = cache(async (): Promise<Membership | null> => {
  const user = await getSessionUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data: profile } = await supabase.from("profiles").select("active_organization_id").eq("id", user.id).maybeSingle();
  let query = supabase
    .from("organization_memberships")
    .select("organization_id, role, organizations(name)")
    .eq("user_id", user.id)
    .is("revoked_at", null)
    .order("created_at")
    .limit(1);
  if (profile?.active_organization_id) query = query.eq("organization_id", profile.active_organization_id);
  const { data } = await query.maybeSingle();
  if (!data) return null;
  return { organizationId: data.organization_id, organizationName: data.organizations?.name ?? "", role: data.role };
});
