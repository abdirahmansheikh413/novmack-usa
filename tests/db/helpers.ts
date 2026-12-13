import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY!;

if (!URL?.includes("127.0.0.1") && !URL?.includes("localhost")) {
  throw new Error("DB tests only run against the local Supabase stack. Refusing to run against " + URL);
}

export type Client = SupabaseClient<Database>;
export const admin: Client = createClient<Database>(URL, SERVICE, { auth: { persistSession: false } });
export const anon = (): Client => createClient<Database>(URL, ANON, { auth: { persistSession: false } });

const run = Date.now().toString(36);
let n = 0;
export const PASSWORD = "testPassw0rd!";

/** Creates a user (verified unless told otherwise) and returns a client signed in as them. */
export async function makeUser(opts: { verified?: boolean; name?: string } = {}) {
  const email = `t${run}-${++n}@example.test`;
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: opts.verified ?? true,
    user_metadata: { full_name: opts.name ?? `Test User ${n}` },
  });
  if (error) throw error;
  const client = anon();
  if (opts.verified ?? true) {
    const { error: e2 } = await client.auth.signInWithPassword({ email, password: PASSWORD });
    if (e2) throw e2;
  }
  return { id: data.user.id, email, client };
}

export const ORG_INPUT = {
  p_contact_name: "Dana Ruiz",
  p_contact_email: "dana@example.test",
  p_contact_phone: "555-010-0100",
  p_fleet_size: 12,
  p_address_line1: "100 Main St",
  p_address_line2: "",
  p_city: "Dallas",
  p_state: "TX",
  p_postal_code: "75201",
  p_country: "US",
  p_language: "en",
};

export async function makeOrg(client: Client, name: string) {
  const { data, error } = await client.rpc("create_organization", { ...ORG_INPUT, p_name: name });
  if (error) throw error;
  return data as string;
}

/** Adds a member directly (invitations arrive in M2). */
export async function addMember(orgId: string, userId: string, role: Database["public"]["Enums"]["member_role"]) {
  const { error } = await admin.from("organization_memberships").insert({ organization_id: orgId, user_id: userId, role });
  if (error) throw error;
}
