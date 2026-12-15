"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { reportRepair, type ReportState } from "@/app/driver/actions";
import { DRIVER_PRIORITY_OPTIONS } from "@/lib/repairs";
import { Field, FormMessage, SelectField } from "@/components/forms/field";
import { SubmitButton } from "@/components/forms/submit-button";
import { cn } from "@/lib/utils";
import { PhotoPicker } from "./photo-picker";
import { uploadRepairPhotos } from "./upload-photos";

export function ReportForm({
  vehicles,
  defaultVehicleId,
  doneHref,
}: {
  vehicles: { id: string; label: string }[];
  defaultVehicleId?: string;
  /** Where to go after sending; `{id}` is replaced with the new repair's id. */
  doneHref: string;
}) {
  const router = useRouter();
  const [state, action] = useActionState<ReportState, FormData>(reportRepair, { ok: false });
  const [photos, setPhotos] = useState<File[]>([]);
  const [priority, setPriority] = useState(state.values?.priority ?? "normal");
  const [uploading, setUploading] = useState(false);
  const handled = useRef<string | null>(null);
  const e = state.fieldErrors ?? {};
  const v = state.values ?? {};

  // After the report is saved, upload the photos, then open the new report.
  useEffect(() => {
    if (!state.ok || !state.repairId || handled.current === state.repairId) return;
    handled.current = state.repairId;
    const id = state.repairId;
    (async () => {
      setUploading(true);
      const failed = photos.length ? await uploadRepairPhotos(id, photos) : [];
      const query = failed.length ? `?photos_failed=${failed.length}` : "?sent=1";
      router.push(doneHref.replace("{id}", id) + query);
    })();
  }, [state, photos, router, doneHref]);

  const busy = uploading || (state.ok && Boolean(state.repairId));

  return (
    <form action={action} className="grid gap-5" noValidate>
      {vehicles.length > 1 ? (
        <SelectField
          name="vehicleId"
          label="Vehicle"
          options={vehicles.map((x) => ({ value: x.id, label: x.label }))}
          defaultValue={v.vehicleId ?? defaultVehicleId ?? vehicles[0]?.id}
          errors={e.vehicleId}
        />
      ) : (
        <input type="hidden" name="vehicleId" value={vehicles[0]?.id ?? ""} />
      )}
      <Field name="title" label="What's wrong?" placeholder="e.g. Air leak at rear brake" required maxLength={120} defaultValue={v.title} errors={e.title} />
      <Field
        name="description"
        label="Details"
        multiline
        required
        placeholder="When did it start? Any warning lights, noises or smells?"
        defaultValue={v.description}
        errors={e.description}
      />
      <fieldset className="grid gap-2">
        <legend className="mb-1 text-sm font-medium">How urgent is it?</legend>
        {DRIVER_PRIORITY_OPTIONS.map((o) => (
          <label
            key={o.value}
            className={cn(
              "flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border bg-background px-4 has-[:checked]:border-primary has-[:checked]:bg-primary/5 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring",
              o.value === "critical" && "has-[:checked]:border-destructive has-[:checked]:bg-destructive/5",
            )}
          >
            <input type="radio" name="priority" value={o.value} checked={priority === o.value} onChange={() => setPriority(o.value)} className="size-5 accent-[var(--primary)]" />
            <span>
              <span className="block font-semibold">{o.label}</span>
              <span className="block text-sm text-muted-foreground">{o.hint}</span>
            </span>
          </label>
        ))}
        {e.priority ? <p className="text-sm font-medium text-destructive">{e.priority[0]}</p> : null}
      </fieldset>
      {priority === "critical" ? (
        <p role="note" className="flex gap-2 rounded-xl bg-destructive/10 p-4 text-sm font-medium text-[oklch(0.45_0.18_27)] dark:text-[oklch(0.8_0.12_22)]">
          <AlertTriangle className="size-5 shrink-0" aria-hidden />
          If the truck is unsafe, it must not be driven. Call your fleet manager now: this report doesn&apos;t send a phone alert.
        </p>
      ) : null}
      <PhotoPicker files={photos} onChange={setPhotos} disabled={busy} />
      <FormMessage state={state.ok ? { ok: true } : state} />
      <SubmitButton pendingText="Sending…" className="w-full">
        {busy ? (uploading ? `Uploading ${photos.length === 1 ? "photo" : "photos"}…` : "Sent") : "Send report"}
      </SubmitButton>
    </form>
  );
}
