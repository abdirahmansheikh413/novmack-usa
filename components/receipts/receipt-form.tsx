"use client";

import { useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Loader2 } from "lucide-react";
import { sha256Hex } from "@/lib/file-hash";
import { sendItem } from "@/lib/driver-send";
import { newItem, outboxAvailable, putOutbox } from "@/lib/outbox";
import { receiptSchema } from "@/lib/validation/invoices";
import { formToObject, invalid } from "@/lib/forms";
import { MAX_UPLOAD_BYTES } from "@/lib/fleet";
import { CATEGORY_LABELS, INVOICE_FILE_ACCEPT, INVOICE_FILE_TYPES, RECEIPT_CATEGORIES } from "@/lib/invoices";
import type { FormState } from "@/lib/forms";
import { Field, FormMessage, SelectField } from "@/components/forms/field";
import { Button } from "@/components/ui/button";

/** Phone-first: take a photo, type the total, send. The office reviews it afterwards. */
export function ReceiptForm({
  vehicles,
  defaultVehicleId,
  today,
  outboxUserId,
}: {
  vehicles: { id: string; label: string }[];
  defaultVehicleId?: string;
  today: string;
  /** With no signal, the receipt is saved on the phone and sent later. */
  outboxUserId: string;
}) {
  const router = useRouter();
  const uid = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [category, setCategory] = useState<string>("fuel");
  const [busy, setBusy] = useState<string | null>(null);
  const [state, setState] = useState<FormState>({ ok: false });
  const e = state.fieldErrors ?? {};
  const v = state.values ?? {};

  function pick(f: File | null) {
    if (preview) URL.revokeObjectURL(preview);
    setFile(f);
    setPreview(f && f.type.startsWith("image/") ? URL.createObjectURL(f) : null);
  }

  async function submit(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    if (busy) return;
    const fd = new FormData(formRef.current!);
    fd.delete("photo");
    setState({ ok: false });
    if (!file) return setState({ ok: false, fieldErrors: { photo: ["Add a photo of the receipt"] }, values: Object.fromEntries([...fd.entries()].map(([k, x]) => [k, String(x)])) });
    if (!(INVOICE_FILE_TYPES as readonly string[]).includes(file.type)) return setState({ ok: false, fieldErrors: { photo: ["Use a JPEG, PNG, WebP photo or a PDF."] } });
    if (file.size > MAX_UPLOAD_BYTES) return setState({ ok: false, fieldErrors: { photo: ["Photos must be 15 MB or smaller."] } });
    const fields = formToObject(fd);
    // Checked here too, so a receipt saved with no signal is complete.
    const parsed = receiptSchema.safeParse(fields);
    if (!parsed.success) return setState(invalid(parsed.error, fields));
    try {
      setBusy("Checking…");
      const item = newItem(outboxUserId, "receipt", fields, [{ name: file.name.slice(0, 200) || "receipt.jpg", type: file.type, blob: file }], await sha256Hex(file));
      item.attempts = 1;
      item.lastTriedAt = new Date().toISOString();
      const res = await sendItem(item, setBusy);
      if (res.result === "sent") return router.push(res.alreadySent ? "/driver?receipt=duplicate" : "/driver?receipt=sent");
      if (res.result === "rejected") return setState({ ...res.state, values: fields });
      if (!outboxAvailable()) return setState({ ok: false, message: "No connection. Try again when you have signal.", values: fields });
      await putOutbox(item);
      // A full page load: with no signal the phone serves its saved copy of the home screen.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full load is needed offline (see above)
      window.location.assign("/driver?saved=receipt");
    } catch {
      setState({ ok: false, message: "Something went wrong. Please try again." });
    } finally {
      setBusy(null);
    }
  }

  return (
    <form ref={formRef} onSubmit={submit} className="grid gap-5" noValidate>
      {vehicles.length > 1 ? (
        <SelectField name="vehicleId" label="Vehicle" options={vehicles.map((x) => ({ value: x.id, label: x.label }))} defaultValue={v.vehicleId ?? defaultVehicleId ?? vehicles[0]?.id} errors={e.vehicleId} />
      ) : (
        <input type="hidden" name="vehicleId" value={vehicles[0]?.id ?? ""} />
      )}

      <div className="grid gap-2">
        <span id={`${uid}-photo-l`} className="text-sm font-medium">
          Receipt photo
        </span>
        <label
          htmlFor={`${uid}-photo`}
          className="flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-primary/50 bg-primary/5 px-4 text-base font-semibold text-primary has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring"
        >
          <Camera className="size-5" aria-hidden />
          {file ? "Retake photo" : "Take or choose a photo"}
          <input
            id={`${uid}-photo`}
            name="photo"
            type="file"
            accept={INVOICE_FILE_ACCEPT}
            capture="environment"
            aria-labelledby={`${uid}-photo-l`}
            aria-invalid={e.photo ? true : undefined}
            className="sr-only"
            onChange={(ev) => pick(ev.target.files?.[0] ?? null)}
            disabled={Boolean(busy)}
          />
        </label>
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element -- local preview of the chosen photo
          <img src={preview} alt="Receipt photo preview" className="max-h-64 w-full rounded-xl border object-contain" />
        ) : file ? (
          <p className="text-sm text-muted-foreground">{file.name}</p>
        ) : null}
        {e.photo ? <p className="text-sm font-medium text-destructive">{e.photo[0]}</p> : null}
      </div>

      <Field name="merchant" label="Where was it bought?" placeholder="e.g. Pilot #412, Joliet IL" maxLength={120} defaultValue={v.merchant} errors={e.merchant} />
      <div className="grid grid-cols-2 gap-4">
        <Field name="amount" label="Total ($)" inputMode="decimal" placeholder="0.00" defaultValue={v.amount} errors={e.amount} />
        <Field name="date" label="Date" type="date" max={today} defaultValue={v.date ?? today} errors={e.date} />
      </div>
      <fieldset className="grid gap-2">
        <legend className="mb-1 text-sm font-medium">What was it for?</legend>
        <div className="grid grid-cols-2 gap-2">
          {RECEIPT_CATEGORIES.map((c) => (
            <label key={c} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border bg-background px-4 has-[:checked]:border-primary has-[:checked]:bg-primary/5 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring">
              <input type="radio" name="category" value={c} checked={category === c} onChange={() => setCategory(c)} className="size-5 accent-[var(--primary)]" />
              {CATEGORY_LABELS[c]}
            </label>
          ))}
        </div>
        {e.category ? <p className="text-sm font-medium text-destructive">{e.category[0]}</p> : null}
      </fieldset>
      <Field name="note" label="Note for the office" multiline maxLength={500} placeholder="Optional" defaultValue={v.note} errors={e.note} />
      <FormMessage state={state} />
      <Button type="submit" size="lg" className="h-14 w-full text-lg" disabled={Boolean(busy)}>
        {busy ? <Loader2 className="animate-spin" aria-hidden /> : null}
        {busy ?? "Send receipt"}
      </Button>
    </form>
  );
}
