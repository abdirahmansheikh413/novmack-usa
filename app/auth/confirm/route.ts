import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/validation/auth";

const TYPES: EmailOtpType[] = ["email", "signup", "recovery", "invite", "email_change"];

/**
 * Target of links in our auth emails. Verifies the one-time token hash and starts a session.
 * Token-hash links (not PKCE codes) work even when the email is opened on a different device.
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const next = safeNext(url.searchParams.get("next"), "/overview");
  const fail = new URL("/login?error=link", url.origin);

  if (!tokenHash || !type || !TYPES.includes(type)) return NextResponse.redirect(fail);
  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
  if (error) return NextResponse.redirect(fail);
  return NextResponse.redirect(new URL(next, url.origin));
}
