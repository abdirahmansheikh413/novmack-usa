"use client";

import { useActionState, useEffect, useRef } from "react";
import { initialFormState, type FormState } from "@/lib/forms";
import { Field, FormMessage } from "@/components/forms/field";
import { SubmitButton } from "@/components/forms/submit-button";

export function VendorForm({
  action,
  defaults = {},
  submitLabel,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  defaults?: Record<string, string | undefined>;
  submitLabel: string;
}) {
  const [state, formAction] = useActionState(action, initialFormState);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state]);
  const v = { ...defaults, ...(state.ok ? {} : state.values) };
  const e = state.fieldErrors ?? {};
  return (
    <form ref={ref} action={formAction} className="grid gap-4" noValidate>
      <Field idPrefix="shop-" name="name" label="Shop name" required defaultValue={v.name} errors={e.name} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field idPrefix="shop-" name="phone" label="Phone (optional)" type="tel" defaultValue={v.phone} errors={e.phone} />
        <Field idPrefix="shop-" name="email" label="Email (optional)" type="email" defaultValue={v.email} errors={e.email} />
      </div>
      <Field idPrefix="shop-" name="address" label="Address (optional)" defaultValue={v.address} errors={e.address} />
      <Field idPrefix="shop-" name="notes" label="Notes (optional)" multiline defaultValue={v.notes} errors={e.notes} />
      <FormMessage state={state} />
      <SubmitButton pendingText="Saving…" className="sm:justify-self-start">
        {submitLabel}
      </SubmitButton>
    </form>
  );
}
