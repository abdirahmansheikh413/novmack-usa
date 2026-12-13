"use client";

import { useActionState } from "react";
import { submitContact } from "@/app/(marketing)/actions";
import { initialFormState } from "@/lib/forms";
import { Field, FormMessage, Honeypot } from "@/components/forms/field";
import { SubmitButton } from "@/components/forms/submit-button";

export function ContactForm() {
  const [state, action] = useActionState(submitContact, initialFormState);
  const v = state.values ?? {};
  const e = state.fieldErrors ?? {};
  if (state.ok) return <FormMessage state={state} />;
  return (
    <form action={action} className="relative grid gap-4" noValidate>
      <Honeypot />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field name="name" label="Full name" autoComplete="name" required defaultValue={v.name} errors={e.name} />
        <Field name="company" label="Company (optional)" autoComplete="organization" defaultValue={v.company} errors={e.company} />
      </div>
      <Field name="email" label="Email" type="email" autoComplete="email" required defaultValue={v.email} errors={e.email} />
      <Field name="message" label="Message" multiline required defaultValue={v.message} errors={e.message} />
      <FormMessage state={state} />
      <SubmitButton pendingText="Sending…" className="sm:justify-self-start">
        Send message
      </SubmitButton>
    </form>
  );
}
