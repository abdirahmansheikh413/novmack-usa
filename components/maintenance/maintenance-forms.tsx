"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { initialFormState, type FormState } from "@/lib/forms";
import { MAINTENANCE_CATEGORIES, MAINTENANCE_LABELS } from "@/lib/maintenance";
import { Field, FormMessage, SelectField } from "@/components/forms/field";
import { SubmitButton } from "@/components/forms/submit-button";

type Action = (prev: FormState, fd: FormData) => Promise<FormState>;
const categoryOptions = MAINTENANCE_CATEGORIES.map((c) => ({ value: c, label: MAINTENANCE_LABELS[c] }));

function useResetOnSuccess(state: FormState) {
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state]);
  return ref;
}

export function ScheduleForm({ action, odometer, today }: { action: Action; odometer: number; today: string }) {
  const [state, formAction] = useActionState(action, initialFormState);
  const ref = useResetOnSuccess(state);
  const v = state.ok ? {} : (state.values ?? {});
  const [category, setCategory] = useState(v.category ?? "oil_change");
  const e = state.fieldErrors ?? {};
  return (
    <form ref={ref} action={formAction} className="grid gap-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField idPrefix="sch-" name="category" label="Type" options={categoryOptions} value={category} onChange={(ev) => setCategory(ev.target.value)} errors={e.category} />
        {category === "custom" ? <Field idPrefix="sch-" name="customLabel" label="Name" placeholder="e.g. DPF cleaning" defaultValue={v.customLabel} errors={e.customLabel} /> : null}
      </div>
      <fieldset className="grid gap-2">
        <legend className="text-sm font-medium">Repeat every (one or both)</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field idPrefix="sch-" name="intervalMiles" label="Miles" inputMode="numeric" placeholder="e.g. 15000" defaultValue={v.intervalMiles} errors={e.intervalMiles} />
          <Field idPrefix="sch-" name="intervalDays" label="Days" inputMode="numeric" placeholder="e.g. 90" defaultValue={v.intervalDays} errors={e.intervalDays} />
        </div>
      </fieldset>
      <fieldset className="grid gap-2">
        <legend className="text-sm font-medium">Last done</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field idPrefix="sch-" name="lastDoneMiles" label="At odometer (miles)" inputMode="numeric" defaultValue={v.lastDoneMiles ?? String(odometer)} errors={e.lastDoneMiles} />
          <Field idPrefix="sch-" name="lastDoneOn" label="On date" type="date" max={today} defaultValue={v.lastDoneOn ?? today} errors={e.lastDoneOn} />
        </div>
      </fieldset>
      <FormMessage state={state} />
      <SubmitButton pendingText="Saving…" className="sm:justify-self-start">
        Add schedule
      </SubmitButton>
    </form>
  );
}

export function RecordForm({
  action,
  odometer,
  today,
  vendors,
  withCategory,
  idPrefix,
}: {
  action: Action;
  odometer: number;
  today: string;
  vendors: { id: string; name: string }[];
  /** For one-off services not tied to a schedule. */
  withCategory?: boolean;
  idPrefix: string;
}) {
  const [state, formAction] = useActionState(action, initialFormState);
  const ref = useResetOnSuccess(state);
  const v = state.ok ? {} : (state.values ?? {});
  const [category, setCategory] = useState(v.category ?? "oil_change");
  const e = state.fieldErrors ?? {};
  return (
    <form ref={ref} action={formAction} className="grid gap-4" noValidate>
      {withCategory ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField idPrefix={idPrefix} name="category" label="Type" options={categoryOptions} value={category} onChange={(ev) => setCategory(ev.target.value)} errors={e.category} />
          {category === "custom" ? <Field idPrefix={idPrefix} name="customLabel" label="What was done" defaultValue={v.customLabel} errors={e.customLabel} /> : null}
        </div>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field idPrefix={idPrefix} name="performedOn" label="Date done" type="date" max={today} defaultValue={v.performedOn ?? today} errors={e.performedOn} />
        <Field idPrefix={idPrefix} name="odometerMiles" label="Odometer (miles)" inputMode="numeric" defaultValue={v.odometerMiles ?? String(odometer)} errors={e.odometerMiles} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          idPrefix={idPrefix}
          name="vendorId"
          label="Shop (optional)"
          options={[{ value: "", label: "In-house / not recorded" }, ...vendors.map((x) => ({ value: x.id, label: x.name }))]}
          defaultValue={v.vendorId ?? ""}
          errors={e.vendorId}
        />
        <Field idPrefix={idPrefix} name="cost" label="Cost ($, optional)" inputMode="decimal" defaultValue={v.cost} errors={e.cost} />
      </div>
      <Field idPrefix={idPrefix} name="notes" label="Notes (optional)" defaultValue={v.notes} errors={e.notes} />
      <FormMessage state={state} />
      <SubmitButton pendingText="Saving…" className="sm:justify-self-start">
        Record service
      </SubmitButton>
    </form>
  );
}
