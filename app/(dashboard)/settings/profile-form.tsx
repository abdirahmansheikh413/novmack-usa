"use client";

import { useActionState } from "react";
import { updateProfile } from "./actions";
import { initialFormState } from "@/lib/forms";
import { LANGUAGES } from "@/lib/validation/common";
import { Field, FormMessage, SelectField } from "@/components/forms/field";
import { SubmitButton } from "@/components/forms/submit-button";

export function ProfileForm({ defaults }: { defaults: { fullName: string; phone: string; language: string } }) {
  const [state, action] = useActionState(updateProfile, initialFormState);
  const v = { ...defaults, ...state.values };
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="grid gap-4" noValidate>
      <Field name="fullName" label="Full name" autoComplete="name" required defaultValue={v.fullName} errors={e.fullName} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field name="phone" label="Phone (optional)" type="tel" autoComplete="tel" defaultValue={v.phone} errors={e.phone} />
        <SelectField name="language" label="Preferred language" options={LANGUAGES} defaultValue={v.language} errors={e.language} />
      </div>
      <FormMessage state={state} />
      <SubmitButton pendingText="Saving…" className="sm:justify-self-start">
        Save profile
      </SubmitButton>
    </form>
  );
}
