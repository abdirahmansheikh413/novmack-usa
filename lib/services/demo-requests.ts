import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

export type LeadInput = {
  source: "demo" | "contact";
  name: string;
  email: string;
  company?: string;
  phone?: string;
  fleetSize?: string;
  message?: string;
};

/** Stores a demo or contact request. Caller must validate and rate-limit first. */
export async function saveLead(input: LeadInput) {
  const { error } = await createAdminClient().from("demo_requests").insert({
    source: input.source,
    name: input.name,
    email: input.email,
    company: input.company ?? null,
    phone: input.phone ?? null,
    fleet_size: input.fleetSize ?? null,
    message: input.message ?? null,
  });
  if (error) throw new Error(`Could not save request: ${error.message}`);
}
