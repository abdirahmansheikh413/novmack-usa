"use client";

import { useActionState } from "react";
import Link from "next/link";
import { initialFormState, type FormState } from "@/lib/forms";
import { US_STATES } from "@/lib/fleet";
import { Field, FormMessage, SelectField } from "@/components/forms/field";
import { SubmitButton } from "@/components/forms/submit-button";
import { buttonVariants } from "@/components/ui/button";

const stateOptions = [{ value: "", label: "—" }, ...US_STATES.map((s) => ({ value: s, label: s }))];

export function DriverForm({
  action,
  defaults = {},
  submitLabel,
  cancelHref,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  defaults?: Record<string, string | undefined>;
  submitLabel: string;
  cancelHref?: string;
}) {
  const [state, formAction] = useActionState(action, initialFormState);
  const v: Record<string, string | undefined> = { ...defaults, ...(state.ok ? {} : state.values) };
  const e = state.fieldErrors ?? {};
  return (
    <form action={formAction} className="grid gap-6" noValidate>
      <Field name="fullName" label="Full name" autoComplete="off" required defaultValue={v.fullName} errors={e.fullName} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field name="email" label="Email (needed to invite them)" type="email" autoComplete="off" defaultValue={v.email} errors={e.email} />
        <Field name="phone" label="Phone (optional)" type="tel" autoComplete="off" defaultValue={v.phone} errors={e.phone} />
      </div>
      <fieldset className="grid gap-4">
        <legend className="mb-2 font-bold">Commercial driver&apos;s license (optional)</legend>
        <div className="grid gap-4 sm:grid-cols-[2fr_1fr_1fr]">
          <Field name="licenseNumber" label="License number" autoComplete="off" defaultValue={v.licenseNumber} errors={e.licenseNumber} />
          <SelectField name="licenseState" label="State" options={stateOptions} defaultValue={v.licenseState ?? ""} errors={e.licenseState} />
          <Field name="licenseExpiresOn" label="Expires" type="date" defaultValue={v.licenseExpiresOn} errors={e.licenseExpiresOn} />
        </div>
      </fieldset>
      <Field name="notes" label="Notes (optional)" multiline defaultValue={v.notes} errors={e.notes} />
      <FormMessage state={state} />
      <div className="flex flex-col-reverse gap-3 sm:flex-row">
        {cancelHref ? (
          <Link href={cancelHref} className={buttonVariants({ variant: "outline", size: "lg", className: "h-11" })}>
            Cancel
          </Link>
        ) : null}
        <SubmitButton pendingText="Saving…">{submitLabel}</SubmitButton>
      </div>
    </form>
  );
}
