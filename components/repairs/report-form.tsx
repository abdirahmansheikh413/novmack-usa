"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Loader2 } from "lucide-react";
import { DRIVER_PRIORITY_OPTIONS } from "@/lib/repairs";
import { reportRepairSchema } from "@/lib/validation/repairs";
import { formToObject, invalid, type FormState } from "@/lib/forms";
import { sendItem } from "@/lib/driver-send";
import { newItem, outboxAvailable, putOutbox } from "@/lib/outbox";
import { Field, FormMessage, SelectField } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { PhotoPicker } from "./photo-picker";

export function ReportForm({
  vehicles,
  defaultVehicleId,
  doneHref,
  outboxUserId,
}: {
  vehicles: { id: string; label: string }[];
  defaultVehicleId?: string;
  /** Where to go after sending; `{id}` is replaced with the new repair's id. */
  doneHref: string;
  /** Drivers: with no signal, the report is saved on the phone and sent later. */
  outboxUserId?: string;
}) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [state, setState] = useState<FormState>({ ok: false });
  const [photos, setPhotos] = useState<File[]>([]);
  const [priority, setPriority] = useState("normal");
  const [busy, setBusy] = useState<string | null>(null);
  const e = state.fieldErrors ?? {};
  const v = state.values ?? {};

  async function submit(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    if (busy) return;
    const fields = formToObject(new FormData(formRef.current!));
    // Checked here too, so a report made with no signal is complete before it's saved.
    const parsed = reportRepairSchema.safeParse(fields);
    if (!parsed.success) return setState(invalid(parsed.error, fields));
    setState({ ok: false });
    setBusy("Sending…");
    const canQueue = Boolean(outboxUserId) && outboxAvailable();
    const item = newItem(outboxUserId ?? "", "report", fields, photos.map((f) => ({ name: f.name, type: f.type, blob: f })));
    item.attempts = 1;
    item.lastTriedAt = new Date().toISOString();
    try {
      const res = await sendItem(item, setBusy);
      if (res.result === "sent") {
        const query = res.photosFailed ? `?photos_failed=${res.photosFailed}` : "?sent=1";
        return router.push(doneHref.replace("{id}", res.repairId!) + query);
      }
      if (res.result === "rejected") return setState({ ...res.state, values: fields });
      if (!canQueue) return setState({ ok: false, message: "No connection. Try again when you have signal.", values: fields });
      await putOutbox(item);
      // A full page load: with no signal the phone serves its saved copy of the home screen.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full load is needed offline (see above)
      window.location.assign("/driver?saved=report");
    } catch {
      setState({ ok: false, message: "Something went wrong. Please try again.", values: fields });
    } finally {
      setBusy(null);
    }
  }

  return (
    <form ref={formRef} onSubmit={submit} className="grid gap-5" noValidate>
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
      <PhotoPicker files={photos} onChange={setPhotos} disabled={Boolean(busy)} />
      <FormMessage state={state} />
      <Button type="submit" size="lg" disabled={Boolean(busy)} aria-disabled={Boolean(busy)} className="h-11 w-full px-5 text-base">
        {busy ? <Loader2 className="animate-spin" aria-hidden /> : null}
        {busy ?? "Send report"}
      </Button>
    </form>
  );
}
