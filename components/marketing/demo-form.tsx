"use client";

import { useActionState } from "react";
import { submitDemoRequest } from "@/app/(marketing)/actions";
import { initialFormState } from "@/lib/forms";
import { FLEET_SIZES } from "@/lib/validation/marketing";
import { Field, FormMessage, Honeypot, SelectField } from "@/components/forms/field";
import { SubmitButton } from "@/components/forms/submit-button";

const SIZE_OPTIONS = [{ value: "", label: "Select fleet size" }, ...FLEET_SIZES.map((s) => ({ value: s, label: `${s} vehicles` }))];

export function DemoForm() {
  const [state, action] = useActionState(submitDemoRequest, initialFormState);
  const v = state.values ?? {};
  const e = state.fieldErrors ?? {};
  if (state.ok) return <FormMessage state={state} />;
  return (
    <form action={action} className="relative grid gap-4" noValidate>
      <Honeypot />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field name="name" label="Full name" autoComplete="name" required defaultValue={v.name} errors={e.name} />
        <Field name="company" label="Company" autoComplete="organization" required defaultValue={v.company} errors={e.company} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field name="email" label="Work email" type="email" autoComplete="email" required defaultValue={v.email} errors={e.email} />
        <Field name="phone" label="Phone (optional)" type="tel" autoComplete="tel" defaultValue={v.phone} errors={e.phone} />
      </div>
      <SelectField name="fleetSize" label="Fleet size" options={SIZE_OPTIONS} defaultValue={v.fleetSize ?? ""} errors={e.fleetSize} />
      <Field name="message" label="What would you like to see? (optional)" multiline defaultValue={v.message} errors={e.message} />
      <FormMessage state={state} />
      <SubmitButton pendingText="Sending…" className="sm:justify-self-start">
        Request a demo
      </SubmitButton>
    </form>
  );
}
