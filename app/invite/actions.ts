"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth/guards";

export type AcceptState = { error?: string };

const token = z.string().regex(/^[A-Za-z0-9_-]{43}$/);

function friendly(message: string) {
  // Messages raised by accept_invitation_row are written for people; anything else is generic.
  return /invitation|organization|email/i.test(message) ? message : "We couldn't accept this invitation. Ask for a new link.";
}

export async function acceptByToken(raw: string, _prev: AcceptState): Promise<AcceptState> {
  await requireUser();
  const parsed = token.safeParse(raw);
  if (!parsed.success) return { error: "This invitation is not valid" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("accept_invitation", { p_token: parsed.data });
  if (error) return { error: friendly(error.message) };
  redirect("/overview");
}

export async function acceptById(id: string, _prev: AcceptState): Promise<AcceptState> {
  await requireUser();
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) return { error: "This invitation is not valid" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("accept_my_invitation", { p_invitation: parsed.data });
  if (error) return { error: friendly(error.message) };
  redirect("/overview");
}
