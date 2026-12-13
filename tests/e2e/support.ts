import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
if (!URL.includes("127.0.0.1") && !URL.includes("localhost")) throw new Error("E2E tests only run against local Supabase");

export const admin = createClient<Database>(URL, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const MAILPIT = "http://127.0.0.1:54324";

export const uniqueEmail = (tag: string) => `e2e-${tag}-${Date.now().toString(36)}@example.test`;

/** Waits for the newest email to `to` in the local Mailpit inbox and returns the /auth/confirm link in it. */
export async function confirmLinkFor(to: string, timeoutMs = 15_000): Promise<string> {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`);
    const list = (await res.json()) as { messages?: { ID: string }[] };
    const id = list.messages?.[0]?.ID;
    if (id) {
      const msg = (await (await fetch(`${MAILPIT}/api/v1/message/${id}`)).json()) as { HTML: string };
      const m = msg.HTML.match(/href="([^"]*\/auth\/confirm[^"]*)"/);
      if (m) return m[1].replaceAll("&amp;", "&");
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`No confirmation email for ${to}`);
}
