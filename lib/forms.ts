import type { z } from "zod";

/** Shape every Server Action returns to its form (used with React's useActionState). */
export type FormState = {
  ok: boolean;
  message?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  values?: Record<string, string>;
};

export const initialFormState: FormState = { ok: false };

/** FormData → plain object of trimmed strings (files and repeated keys are not used in these forms). */
export function formToObject(fd: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of fd.entries()) if (typeof v === "string") out[k] = v.trim();
  return out;
}

export function invalid(error: z.ZodError, values: Record<string, string>, message = "Please fix the highlighted fields."): FormState {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    (fieldErrors[key] ??= []).push(issue.message);
  }
  // Never echo passwords back to the browser.
  const safe = { ...values };
  delete safe.password;
  delete safe.confirmPassword;
  return { ok: false, message, fieldErrors, values: safe };
}
