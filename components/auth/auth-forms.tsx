"use client";

import Link from "next/link";
import { useActionState } from "react";
import { forgotPassword, login, register, resendVerification, resetPassword } from "@/app/(auth)/actions";
import { initialFormState } from "@/lib/forms";
import { Field, FormMessage } from "@/components/forms/field";
import { SubmitButton } from "@/components/forms/submit-button";

const PW_HINT = "At least 10 characters, with letters and numbers.";

export function LoginForm({ next, linkError }: { next?: string; linkError?: boolean }) {
  const [state, action] = useActionState(login, initialFormState);
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="grid gap-4" noValidate>
      {linkError && !state.message ? (
        <FormMessage state={{ ok: false, message: "That link is invalid or has expired. Log in, or request a new link." }} />
      ) : null}
      <input type="hidden" name="next" value={next ?? ""} />
      <Field name="email" label="Email" type="email" autoComplete="email" required defaultValue={state.values?.email} errors={e.email} />
      <Field name="password" label="Password" type="password" autoComplete="current-password" required errors={e.password} />
      <div className="-mt-1 text-right text-sm">
        <Link href="/forgot-password" className="font-medium text-primary hover:underline">
          Forgot password?
        </Link>
      </div>
      <FormMessage state={state} />
      <SubmitButton pendingText="Logging in…">Log in</SubmitButton>
    </form>
  );
}

export function RegisterForm({ invite }: { invite?: string }) {
  const [state, action] = useActionState(register, initialFormState);
  const v = state.values ?? {};
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="grid gap-4" noValidate>
      <Field name="fullName" label="Full name" autoComplete="name" required defaultValue={v.fullName} errors={e.fullName} />
      <Field
        name="email"
        label="Work email"
        type="email"
        autoComplete="email"
        required
        defaultValue={v.email}
        errors={e.email}
        hint={invite ? "Use the email address your invitation was sent to." : undefined}
      />
      <Field name="password" label="Password" type="password" autoComplete="new-password" required hint={PW_HINT} errors={e.password} />
      <FormMessage state={state} />
      <SubmitButton pendingText="Creating account…">Create account</SubmitButton>
      <p className="text-sm text-muted-foreground">
        By creating an account you agree to the{" "}
        <Link href="/terms" className="font-medium text-primary hover:underline">
          Terms of service
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className="font-medium text-primary hover:underline">
          Privacy policy
        </Link>
        .
      </p>
    </form>
  );
}

export function ResendVerificationForm() {
  const [state, action] = useActionState(resendVerification, initialFormState);
  return (
    <form action={action} className="grid gap-4" noValidate>
      <Field name="email" label="Email" type="email" autoComplete="email" required defaultValue={state.values?.email} errors={state.fieldErrors?.email} />
      <FormMessage state={state} />
      <SubmitButton pendingText="Sending…">Resend verification email</SubmitButton>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [state, action] = useActionState(forgotPassword, initialFormState);
  if (state.ok) return <FormMessage state={state} />;
  return (
    <form action={action} className="grid gap-4" noValidate>
      <Field name="email" label="Email" type="email" autoComplete="email" required defaultValue={state.values?.email} errors={state.fieldErrors?.email} />
      <FormMessage state={state} />
      <SubmitButton pendingText="Sending…">Send reset link</SubmitButton>
    </form>
  );
}

export function ResetPasswordForm() {
  const [state, action] = useActionState(resetPassword, initialFormState);
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="grid gap-4" noValidate>
      <Field name="password" label="New password" type="password" autoComplete="new-password" required hint={PW_HINT} errors={e.password} />
      <Field name="confirmPassword" label="Confirm new password" type="password" autoComplete="new-password" required errors={e.confirmPassword} />
      <FormMessage state={state} />
      <SubmitButton pendingText="Saving…">Set new password</SubmitButton>
    </form>
  );
}
