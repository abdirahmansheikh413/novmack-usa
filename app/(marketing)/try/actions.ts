"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { DEMO_ACCOUNTS, DEMO_ROLES, demoEnabled } from "@/lib/demo";
import { allow } from "@/lib/services/rate-limit";
import { clientIp } from "@/lib/request";

/**
 * Signs the visitor in as one of the demo logins, without a password:
 * 1. the server (service-role key) asks Supabase Auth for a one-time sign-in token for that login,
 * 2. then immediately redeems it, which sets the normal session cookies.
 * Nothing is emailed, and the token never reaches the browser. The demo logins have random
 * passwords nobody knows, so this is the only way in, and it works only while DEMO_MODE=on.
 */
export async function startDemo(fd: FormData) {
  if (!demoEnabled()) redirect("/try");
  const role = z.enum(DEMO_ROLES).safeParse(fd.get("role"));
  if (!role.success) redirect("/try");
  if (!(await allow(`demo:${await clientIp()}`, 30, 3600))) redirect("/try?error=busy");

  const { data, error } = await createAdminClient().auth.admin.generateLink({ type: "magiclink", email: DEMO_ACCOUNTS[role.data].email });
  if (error || !data.properties?.hashed_token) {
    console.error("demo generateLink failed", error?.code, error?.message);
    redirect("/try?error=unavailable");
  }
  const supabase = await createClient();
  const { error: verifyError } = await supabase.auth.verifyOtp({ type: "magiclink", token_hash: data.properties.hashed_token });
  if (verifyError) {
    console.error("demo verifyOtp failed", verifyError.code, verifyError.message);
    redirect("/try?error=unavailable");
  }
  redirect(DEMO_ACCOUNTS[role.data].landing);
}
