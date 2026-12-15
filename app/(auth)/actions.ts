"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { forgotPasswordSchema, loginSchema, registerSchema, resetPasswordSchema, safeNext } from "@/lib/validation/auth";
import { formToObject, invalid, type FormState } from "@/lib/forms";
import { allow } from "@/lib/services/rate-limit";
import { clientIp } from "@/lib/request";
import { publicEnv } from "@/lib/env";

const SLOW_DOWN = "Too many attempts. Please wait a few minutes and try again.";
const site = () => publicEnv.NEXT_PUBLIC_SITE_URL;

export async function login(_prev: FormState, fd: FormData): Promise<FormState> {
  const values = formToObject(fd);
  const parsed = loginSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  const { email, password } = parsed.data;
  const ip = await clientIp();
  if (!(await allow(`login:${ip}`, 20, 600)) || !(await allow(`login:${email}`, 8, 600)))
    return { ok: false, message: SLOW_DOWN, values: { email } };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    if (error.code === "email_not_confirmed") redirect("/verify-email");
    // One message for wrong email or wrong password, so attackers can't tell which accounts exist.
    return { ok: false, message: "That email and password don't match an account.", values: { email } };
  }
  redirect(safeNext(values.next, "/overview"));
}

export async function register(_prev: FormState, fd: FormData): Promise<FormState> {
  const values = formToObject(fd);
  const parsed = registerSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  if (!(await allow(`register:${await clientIp()}`, 5, 3600))) return { ok: false, message: SLOW_DOWN, values };

  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: { data: { full_name: parsed.data.fullName }, emailRedirectTo: `${site()}/auth/confirm?next=/onboarding` },
    // Invitations are matched to the verified email on the onboarding screen, so no token is carried here.
  });
  if (error) {
    if (error.code === "weak_password") return { ok: false, fieldErrors: { password: [error.message] }, values };
    console.error("signUp failed", error.code, error.message);
    return { ok: false, message: "We couldn't create your account. Please try again.", values };
  }
  // Supabase returns success even if the email is already registered (no account enumeration).
  redirect("/verify-email?sent=1");
}

export async function resendVerification(_prev: FormState, fd: FormData): Promise<FormState> {
  const values = formToObject(fd);
  const parsed = forgotPasswordSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  if (!(await allow(`resend:${await clientIp()}`, 5, 3600))) return { ok: false, message: SLOW_DOWN, values };
  const supabase = await createClient();
  await supabase.auth.resend({ type: "signup", email: parsed.data.email, options: { emailRedirectTo: `${site()}/auth/confirm?next=/onboarding` } });
  return { ok: true, message: "If that address has an unverified account, we've sent a new link." };
}

export async function forgotPassword(_prev: FormState, fd: FormData): Promise<FormState> {
  const values = formToObject(fd);
  const parsed = forgotPasswordSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  if (!(await allow(`forgot:${await clientIp()}`, 5, 3600))) return { ok: false, message: SLOW_DOWN, values };
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, { redirectTo: `${site()}/reset-password` });
  if (error) console.error("resetPasswordForEmail failed", error.code);
  return { ok: true, message: "If an account exists for that email, a reset link is on its way. It expires in one hour." };
}

export async function resetPassword(_prev: FormState, fd: FormData): Promise<FormState> {
  const values = formToObject(fd);
  const parsed = resetPasswordSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { ok: false, message: "Your reset link has expired. Request a new one." };
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    if (error.code === "same_password") return { ok: false, fieldErrors: { password: ["Choose a password you haven't used here before."] } };
    if (error.code === "weak_password") return { ok: false, fieldErrors: { password: [error.message] } };
    return { ok: false, message: "We couldn't update your password. Request a new reset link and try again." };
  }
  redirect("/overview");
}
