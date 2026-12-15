"use client";

import { useActionState } from "react";
import { createOrganization } from "./actions";
import { initialFormState, type FormState } from "@/lib/forms";
import { LANGUAGES } from "@/lib/validation/common";
import { Field, FormMessage, SelectField } from "@/components/forms/field";
import { SubmitButton } from "@/components/forms/submit-button";

/** Company details form. Used to create the organization and, in Settings, to edit it. */
export function OnboardingForm({
  defaults,
  action: serverAction = createOrganization,
  submitLabel = "Create organization",
  pendingLabel = "Creating organization…",
}: {
  defaults: Record<string, string | undefined>;
  action?: (prev: FormState, fd: FormData) => Promise<FormState>;
  submitLabel?: string;
  pendingLabel?: string;
}) {
  const [state, action] = useActionState(serverAction, initialFormState);
  const v: Record<string, string | undefined> = { ...defaults, ...(state.ok ? {} : state.values) };
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="grid gap-8" noValidate>
      <fieldset className="grid gap-4">
        <legend className="mb-2 text-lg font-bold">Company</legend>
        <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
          <Field idPrefix="org-" name="companyName" label="Company name" autoComplete="organization" required defaultValue={v.companyName} errors={e.companyName} />
          <Field idPrefix="org-" name="fleetSize" label="Fleet size" type="number" inputMode="numeric" min={1} required hint="Number of vehicles" defaultValue={v.fleetSize} errors={e.fleetSize} />
        </div>
        <SelectField idPrefix="org-" name="language" label="Company language" options={LANGUAGES} defaultValue={v.language ?? "en"} errors={e.language} />
      </fieldset>

      <fieldset className="grid gap-4">
        <legend className="mb-2 text-lg font-bold">Primary contact</legend>
        <Field idPrefix="org-" name="contactName" label="Contact name" autoComplete="name" required defaultValue={v.contactName} errors={e.contactName} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field idPrefix="org-" name="contactEmail" label="Contact email" type="email" autoComplete="email" required defaultValue={v.contactEmail} errors={e.contactEmail} />
          <Field idPrefix="org-" name="contactPhone" label="Company phone (optional)" type="tel" autoComplete="tel" defaultValue={v.contactPhone} errors={e.contactPhone} />
        </div>
      </fieldset>

      <fieldset className="grid gap-4">
        <legend className="mb-2 text-lg font-bold">Business address</legend>
        <Field idPrefix="org-" name="addressLine1" label="Street address" autoComplete="address-line1" required defaultValue={v.addressLine1} errors={e.addressLine1} />
        <Field idPrefix="org-" name="addressLine2" label="Suite, unit (optional)" autoComplete="address-line2" defaultValue={v.addressLine2} errors={e.addressLine2} />
        <div className="grid gap-4 sm:grid-cols-[2fr_1fr_1fr]">
          <Field idPrefix="org-" name="city" label="City" autoComplete="address-level2" required defaultValue={v.city} errors={e.city} />
          <Field idPrefix="org-" name="state" label="State" autoComplete="address-level1" required defaultValue={v.state} errors={e.state} />
          <Field idPrefix="org-" name="postalCode" label="ZIP code" autoComplete="postal-code" required defaultValue={v.postalCode} errors={e.postalCode} />
        </div>
        <input type="hidden" name="country" value="US" />
      </fieldset>

      <FormMessage state={state} />
      <SubmitButton pendingText={pendingLabel} className="sm:justify-self-start">
        {submitLabel}
      </SubmitButton>
    </form>
  );
}
