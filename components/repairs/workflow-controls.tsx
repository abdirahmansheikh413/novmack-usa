"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, Undo2 } from "lucide-react";
import { initialFormState, type FormState } from "@/lib/forms";
import { NEXT_STEPS, PRIORITY_LABELS, type RepairStatus } from "@/lib/repairs";
import { centsToInput } from "@/lib/money";
import { Field, FormMessage, SelectField } from "@/components/forms/field";
import { SubmitButton } from "@/components/forms/submit-button";
import { Button } from "@/components/ui/button";
import { PhotoPicker } from "./photo-picker";
import { uploadRepairPhotos } from "./upload-photos";

type Action = (prev: FormState, fd: FormData) => Promise<FormState>;

export function StepButtons({
  status,
  move,
  cancel,
}: {
  status: RepairStatus;
  move: (to: string) => Promise<{ error?: string }>;
  cancel: (reason: string) => Promise<{ error?: string }>;
}) {
  const [pending, start] = useTransition();
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState("");
  const closed = status === "completed" || status === "cancelled";
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-2">
        {NEXT_STEPS[status].map((s) => (
          <Button
            key={s.to}
            size="lg"
            className="h-11"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await move(s.to);
                if (r.error) toast.error(r.error);
                else toast.success(`${s.label}: done`);
              })
            }
          >
            {s.label}
          </Button>
        ))}
        {!closed && !cancelling ? (
          <Button variant="outline" size="lg" className="h-11" onClick={() => setCancelling(true)}>
            Cancel repair
          </Button>
        ) : null}
      </div>
      {cancelling ? (
        <div className="grid gap-2 rounded-xl border p-4">
          <label htmlFor="cancel-reason" className="text-sm font-medium">
            Why is this repair being cancelled?
          </label>
          <input
            id="cancel-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={500}
            className="h-11 rounded-lg border border-input bg-background px-3 text-base dark:bg-input/30"
          />
          <div className="flex gap-2">
            <Button
              variant="destructive"
              size="lg"
              className="h-11"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const r = await cancel(reason);
                  if (r.error) toast.error(r.error);
                  else {
                    toast.success("Repair cancelled");
                    setCancelling(false);
                  }
                })
              }
            >
              Cancel repair
            </Button>
            <Button variant="ghost" size="lg" className="h-11" onClick={() => setCancelling(false)}>
              Keep it open
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function ApprovalForm({ action, estimateCents }: { action: Action; estimateCents: number | null }) {
  const [state, formAction] = useActionState(action, initialFormState);
  const e = state.fieldErrors ?? {};
  return (
    <form action={formAction} className="grid gap-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-[12rem_1fr]">
        <Field name="amount" label="Approved amount ($)" inputMode="decimal" defaultValue={state.values?.amount ?? centsToInput(estimateCents)} errors={e.amount} />
        <Field name="note" label="Note (required to send back)" defaultValue={state.values?.note} errors={e.note} />
      </div>
      <FormMessage state={state} />
      <div className="flex flex-wrap gap-2">
        <SubmitButtonWithValue name="decision" value="approved" label="Approve" icon={<Check aria-hidden />} />
        <SubmitButtonWithValue name="decision" value="rejected" label="Send back for review" icon={<Undo2 aria-hidden />} variant="outline" />
      </div>
    </form>
  );
}

function SubmitButtonWithValue({ name, value, label, icon, variant }: { name: string; value: string; label: string; icon: React.ReactNode; variant?: "outline" }) {
  return (
    <Button type="submit" name={name} value={value} size="lg" variant={variant} className="h-11 px-5">
      {icon} {label}
    </Button>
  );
}

export function DetailsForm({
  action,
  vendors,
  defaults,
  closed,
}: {
  action: Action;
  vendors: { id: string; name: string }[];
  defaults: { vendorId: string; estimated: number | null; actual: number | null; priority: string };
  closed: boolean;
}) {
  const [state, formAction] = useActionState(action, initialFormState);
  const e = state.fieldErrors ?? {};
  const v = state.ok ? {} : (state.values ?? {});
  return (
    <form action={formAction} className="grid gap-4" noValidate>
      {closed ? (
        <>
          <input type="hidden" name="vendorId" value={defaults.vendorId} />
          <input type="hidden" name="estimatedCost" value={centsToInput(defaults.estimated)} />
          <input type="hidden" name="priority" value={defaults.priority} />
        </>
      ) : (
        <>
          <SelectField
            name="vendorId"
            label="Repair shop"
            options={[{ value: "", label: "Not assigned" }, ...vendors.map((x) => ({ value: x.id, label: x.name }))]}
            defaultValue={v.vendorId ?? defaults.vendorId}
            errors={e.vendorId}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField
              name="priority"
              label="Priority"
              options={Object.entries(PRIORITY_LABELS).map(([value, label]) => ({ value, label }))}
              defaultValue={v.priority ?? defaults.priority}
              errors={e.priority}
            />
            <Field name="estimatedCost" label="Estimated cost ($)" inputMode="decimal" defaultValue={v.estimatedCost ?? centsToInput(defaults.estimated)} errors={e.estimatedCost} />
          </div>
        </>
      )}
      <Field name="actualCost" label="Final cost ($)" inputMode="decimal" hint="Fill in when the shop's bill arrives" defaultValue={v.actualCost ?? centsToInput(defaults.actual)} errors={e.actualCost} />
      <FormMessage state={state} />
      <SubmitButton pendingText="Saving…" className="sm:justify-self-start">
        Save details
      </SubmitButton>
    </form>
  );
}

export function CommentForm({ action }: { action: Action }) {
  const [state, formAction] = useActionState(action, initialFormState);
  const ref = useRef<HTMLFormElement>(null);
  // Each successful submit returns a new state object; clear the box when that happens.
  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} action={formAction} className="grid gap-3" noValidate>
      <Field name="text" label="Add a comment" multiline defaultValue={state.ok ? "" : state.values?.text} errors={state.fieldErrors?.text} />
      <SubmitButton pendingText="Adding…" className="sm:justify-self-start">
        Add comment
      </SubmitButton>
    </form>
  );
}

export function AddPhotos({ repairId }: { repairId: string }) {
  const router = useRouter();
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  return (
    <div className="grid gap-3">
      <PhotoPicker files={files} onChange={setFiles} disabled={busy} />
      {files.length ? (
        <Button
          size="lg"
          className="h-11 sm:justify-self-start"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            const failed = await uploadRepairPhotos(repairId, files);
            setBusy(false);
            setFiles([]);
            if (failed.length) toast.error(failed.join("\n"));
            else toast.success("Photos added");
            router.refresh();
          }}
        >
          {busy ? "Uploading…" : `Upload ${files.length} ${files.length === 1 ? "photo" : "photos"}`}
        </Button>
      ) : null}
    </div>
  );
}
