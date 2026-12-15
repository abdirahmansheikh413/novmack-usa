"use client";

import { useActionState } from "react";
import Link from "next/link";
import { initialFormState, type FormState } from "@/lib/forms";
import { CATEGORY_LABELS, STATUS_LABELS, US_STATES } from "@/lib/fleet";
import { CATEGORIES, STATUSES } from "@/lib/validation/fleet";
import { Field, FormMessage, SelectField } from "@/components/forms/field";
import { SubmitButton } from "@/components/forms/submit-button";
import { buttonVariants } from "@/components/ui/button";

const categoryOptions = [{ value: "", label: "Choose…" }, ...CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABELS[c] }))];
const statusOptions = STATUSES.map((s) => ({ value: s, label: STATUS_LABELS[s] }));
const stateOptions = [{ value: "", label: "—" }, ...US_STATES.map((s) => ({ value: s, label: s }))];

export function VehicleForm({
  action,
  defaults = {},
  submitLabel,
  cancelHref,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  defaults?: Record<string, string | undefined>;
  submitLabel: string;
  cancelHref: string;
}) {
  const [state, formAction] = useActionState(action, initialFormState);
  const v: Record<string, string | undefined> = { status: "active", ...defaults, ...state.values };
  const e = state.fieldErrors ?? {};
  return (
    <form action={formAction} className="grid gap-8" noValidate>
      <fieldset className="grid gap-4">
        <legend className="mb-2 text-lg font-bold">Identification</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="unitNumber" label="Unit number" required hint="Your internal truck or trailer number" defaultValue={v.unitNumber} errors={e.unitNumber} />
          <SelectField name="category" label="Category" options={categoryOptions} defaultValue={v.category ?? ""} errors={e.category} required />
        </div>
        <Field name="vin" label="VIN (optional)" autoCapitalize="characters" maxLength={17} spellCheck={false} className="font-mono" hint="17 characters" defaultValue={v.vin} errors={e.vin} />
      </fieldset>

      <fieldset className="grid gap-4">
        <legend className="mb-2 text-lg font-bold">Vehicle</legend>
        <div className="grid gap-4 sm:grid-cols-[1fr_1fr_8rem]">
          <Field name="make" label="Make" required defaultValue={v.make} errors={e.make} />
          <Field name="model" label="Model" required defaultValue={v.model} errors={e.model} />
          <Field name="year" label="Year" type="number" inputMode="numeric" required defaultValue={v.year} errors={e.year} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="engineType" label="Engine (optional)" placeholder="e.g. Cummins X15" defaultValue={v.engineType} errors={e.engineType} />
          <Field
            name="odometerMiles"
            label="Odometer (miles)"
            type="number"
            inputMode="numeric"
            min={0}
            required
            defaultValue={v.odometerMiles ?? "0"}
            errors={e.odometerMiles}
          />
        </div>
      </fieldset>

      <fieldset className="grid gap-4">
        <legend className="mb-2 text-lg font-bold">Registration</legend>
        <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
          <Field name="licensePlate" label="License plate (optional)" autoCapitalize="characters" defaultValue={v.licensePlate} errors={e.licensePlate} />
          <SelectField name="licenseState" label="Plate state" options={stateOptions} defaultValue={v.licenseState ?? ""} errors={e.licenseState} />
        </div>
      </fieldset>

      <fieldset className="grid gap-4">
        <legend className="mb-2 text-lg font-bold">Status</legend>
        <SelectField name="status" label="Current status" options={statusOptions} defaultValue={v.status} errors={e.status} />
        <Field name="notes" label="Notes (optional)" multiline defaultValue={v.notes} errors={e.notes} />
      </fieldset>

      <FormMessage state={state} />
      <div className="flex flex-col-reverse gap-3 sm:flex-row">
        <Link href={cancelHref} className={buttonVariants({ variant: "outline", size: "lg", className: "h-11" })}>
          Cancel
        </Link>
        <SubmitButton pendingText="Saving…">{submitLabel}</SubmitButton>
      </div>
    </form>
  );
}
