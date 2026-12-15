"use client";

import { useActionState, useState, useTransition } from "react";
import { toast } from "sonner";
import { Archive, ArchiveRestore } from "lucide-react";
import { initialFormState, type FormState } from "@/lib/forms";
import { Field, FormMessage } from "@/components/forms/field";
import { SubmitButton } from "@/components/forms/submit-button";
import { Button } from "@/components/ui/button";

type Action = (prev: FormState, fd: FormData) => Promise<FormState>;

export function MileageForm({ action, current }: { action: Action; current: number }) {
  const [state, formAction] = useActionState(action, initialFormState);
  const e = state.fieldErrors ?? {};
  return (
    <form action={formAction} className="grid gap-4" noValidate key={state.ok ? state.message : "form"}>
      <div className="grid gap-4 sm:grid-cols-[12rem_1fr]">
        <Field
          name="odometerMiles"
          label="Odometer reading"
          type="number"
          inputMode="numeric"
          min={0}
          required
          defaultValue={state.ok ? "" : state.values?.odometerMiles}
          placeholder={String(current)}
          errors={e.odometerMiles}
        />
        <Field name="note" label="Note (optional)" defaultValue={state.ok ? "" : state.values?.note} errors={e.note} hint="Required when correcting a reading downward" />
      </div>
      <FormMessage state={state} />
      <SubmitButton pendingText="Saving…" className="sm:justify-self-start">
        Record mileage
      </SubmitButton>
    </form>
  );
}

export function AssignForm({ action, drivers, currentDriverId }: { action: Action; drivers: { id: string; name: string }[]; currentDriverId?: string }) {
  const [state, formAction] = useActionState(action, initialFormState);
  return (
    <form action={formAction} className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
      <div className="grid gap-1.5">
        <label htmlFor="driverId" className="text-sm font-medium">
          Assigned driver
        </label>
        <select id="driverId" name="driverId" defaultValue={currentDriverId ?? ""} className="h-11 rounded-lg border border-input bg-background px-3 text-base dark:bg-input/30">
          <option value="">No driver</option>
          {drivers.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
      </div>
      <SubmitButton pendingText="Saving…">Save assignment</SubmitButton>
      <div className="sm:col-span-2">
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function ArchiveButton({ archived, onToggle }: { archived: boolean; onToggle: () => Promise<void> }) {
  const [confirming, setConfirming] = useState(false);
  const [pending, start] = useTransition();
  const run = () =>
    start(async () => {
      await onToggle();
      toast.success(archived ? "Vehicle restored" : "Vehicle archived");
      setConfirming(false);
    });
  if (archived)
    return (
      <Button variant="outline" size="lg" className="h-11" onClick={run} disabled={pending}>
        <ArchiveRestore aria-hidden /> Restore
      </Button>
    );
  return confirming ? (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Confirm archive">
      <span className="text-sm">Archive this vehicle? Its history is kept and its driver is unassigned.</span>
      <Button variant="destructive" size="lg" className="h-11" onClick={run} disabled={pending}>
        Archive
      </Button>
      <Button variant="ghost" size="lg" className="h-11" onClick={() => setConfirming(false)}>
        Cancel
      </Button>
    </div>
  ) : (
    <Button variant="outline" size="lg" className="h-11" onClick={() => setConfirming(true)}>
      <Archive aria-hidden /> Archive
    </Button>
  );
}
