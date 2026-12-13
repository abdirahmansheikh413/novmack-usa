import { z } from "zod";
import { email, name } from "./common";

/** Mirrors supabase/config.jsonc: 10+ characters with letters and digits. */
export const password = z
  .string()
  .min(10, "Use at least 10 characters")
  .max(72, "72 characters at most")
  .regex(/[A-Za-z]/, "Include at least one letter")
  .regex(/[0-9]/, "Include at least one number");

export const loginSchema = z.object({ email, password: z.string().min(1, "Enter your password") });

export const registerSchema = z.object({ fullName: name, email, password });

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z
  .object({ password, confirmPassword: z.string() })
  .refine((v) => v.password === v.confirmPassword, { path: ["confirmPassword"], message: "Passwords don't match" });

/** Only allow same-site relative redirects after login, to prevent open redirects. */
export function safeNext(next: unknown, fallback = "/overview"): string {
  return typeof next === "string" && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : fallback;
}
