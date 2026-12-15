"use client";

import { useId, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, Loader2, Plus, Trash2 } from "lucide-react";
import { prepareInvoice, saveInvoice } from "@/app/(dashboard)/invoices/actions";
import { createClient } from "@/lib/supabase/browser";
import { sha256Hex } from "@/lib/file-hash";
import { MAX_UPLOAD_BYTES } from "@/lib/fleet";
import { CATEGORY_LABELS, EXPENSE_CATEGORIES, INVOICE_FILE_ACCEPT, INVOICE_FILE_TYPES, LINE_KIND_LABELS, lineAmount, type LineKind } from "@/lib/invoices";
import { formatCents, parseDollarsToCents } from "@/lib/money";
import type { FormState } from "@/lib/forms";
import { Field, FormMessage, SelectField } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Option = { id: string; label: string };
type Line = { kind: LineKind; description: string; quantity: string; unitPrice: string };

const cents = (s: string) => {
  const c = parseDollarsToCents(s);
  return c === null || Number.isNaN(c) ? 0 : c;
};

export function InvoiceForm({
  invoiceId = null,
  hasFile = false,
  vendors,
  vehicles,
  repairs,
  defaults = {},
  defaultLines = [],
  cancelHref,
}: {
  invoiceId?: string | null;
  hasFile?: boolean;
  vendors: Option[];
  vehicles: Option[];
  repairs: (Option & { vehicleId: string })[];
  defaults?: Record<string, string>;
  defaultLines?: Line[];
  cancelHref: string;
}) {
  const router = useRouter();
  const uid = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<FormState>({ ok: false });
  const [busy, setBusy] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [vendorId, setVendorId] = useState(defaults.vendorId ?? (vendors.length ? "" : "other"));
  const [vehicleId, setVehicleId] = useState(defaults.vehicleId ?? "");
  const [repairId, setRepairId] = useState(defaults.repairId ?? "");
  const [status, setStatus] = useState(defaults.status ?? "unpaid");
  const [itemized, setItemized] = useState(defaultLines.length > 0);
  const [lines, setLines] = useState<Line[]>(defaultLines.length ? defaultLines : [{ kind: "labor", description: "", quantity: "1", unitPrice: "" }]);
  const [amounts, setAmounts] = useState({ labor: defaults.labor ?? "", parts: defaults.parts ?? "", other: defaults.other ?? "", tax: defaults.tax ?? "" });
  const e = state.fieldErrors ?? {};
  const v = { ...defaults, ...(state.values ?? {}) };

  const lineTotal = (l: Line) => lineAmount(Number(l.quantity) || 0, cents(l.unitPrice));
  const subtotal = itemized ? lines.reduce((s, l) => s + lineTotal(l), 0) : cents(amounts.labor) + cents(amounts.parts) + cents(amounts.other);
  const total = subtotal + cents(amounts.tax);

  function pickRepair(id: string) {
    setRepairId(id);
    const r = repairs.find((x) => x.id === id);
    if (r) setVehicleId(r.vehicleId);
  }
  const visibleRepairs = vehicleId ? repairs.filter((r) => r.vehicleId === vehicleId) : repairs;

  async function submit(ev: React.FormEvent<HTMLFormElement>, confirmDuplicate = false) {
    ev.preventDefault();
    if (busy) return;
    const fd = new FormData(formRef.current!);
    fd.delete("file");
    fd.set("items", itemized ? JSON.stringify(lines) : "");
    if (confirmDuplicate) fd.set("confirmDuplicate", "1");
    const file = fileRef.current?.files?.[0] ?? null;

    setState({ ok: false });
    if (file) {
      if (!(INVOICE_FILE_TYPES as readonly string[]).includes(file.type)) return setState({ ok: false, fieldErrors: { file: ["Upload a PDF, JPEG, PNG or WebP file."] } });
      if (file.size > MAX_UPLOAD_BYTES) return setState({ ok: false, fieldErrors: { file: ["Files must be 15 MB or smaller."] } });
    }
    try {
      setBusy("Checking…");
      const meta = file ? { fileName: file.name.slice(0, 200) || "invoice", mimeType: file.type as (typeof INVOICE_FILE_TYPES)[number], size: file.size, sha256: await sha256Hex(file) } : null;
      const prep = await prepareInvoice(invoiceId, fd, meta);
      if (!prep.ok) return setState(prep.state);
      if (prep.warning) return setWarning(prep.warning);
      setWarning(null);

      if (meta && prep.upload) {
        setBusy("Uploading file…");
        const { error } = await createClient().storage.from("documents").uploadToSignedUrl(prep.upload.path, prep.upload.token, file!, { contentType: file!.type });
        if (error) return setState({ ok: false, message: "The upload failed. Check your connection and try again." });
      }
      setBusy("Saving…");
      const saved = await saveInvoice(invoiceId, fd, meta && prep.upload ? { ...meta, path: prep.upload.path } : null);
      if (!saved.ok) return setState(saved.state);
      router.push(`/invoices/${saved.id}${invoiceId ? "" : "?saved=1"}`);
    } catch {
      setState({ ok: false, message: "Something went wrong. Please try again." });
    } finally {
      setBusy(null);
    }
  }

  const duplicateId = state.values?.duplicateId;

  return (
    <form ref={formRef} onSubmit={(ev) => submit(ev)} className="grid gap-8" noValidate>
      {!hasFile ? (
        <section className="grid gap-3" aria-labelledby={`${uid}-file-h`}>
          <h2 id={`${uid}-file-h`} className="text-lg font-bold">
            Original file
          </h2>
          <div className="grid gap-1.5">
            <label htmlFor={`${uid}-file`} className="text-sm font-medium">
              Invoice PDF or photo <span className="font-normal text-muted-foreground">(optional)</span>
            </label>
            <input
              ref={fileRef}
              id={`${uid}-file`}
              name="file"
              type="file"
              accept={INVOICE_FILE_ACCEPT}
              aria-invalid={e.file ? true : undefined}
              aria-describedby={`${uid}-file-hint`}
              className="min-h-11 rounded-lg border border-input bg-background px-3 py-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-primary/10 file:px-3 file:py-1.5 file:font-medium file:text-primary aria-invalid:border-destructive dark:bg-input/30"
            />
            {e.file ? (
              <p className="text-sm font-medium text-destructive">{e.file[0]}</p>
            ) : (
              <p id={`${uid}-file-hint`} className="text-sm text-muted-foreground">
                PDF, JPEG, PNG or WebP, up to 15 MB. Stored privately; the original is kept unchanged.
              </p>
            )}
          </div>
          <p className="rounded-lg bg-muted px-4 py-3 text-sm text-muted-foreground">
            Reading the amounts from the file automatically is coming in Phase 2. For now, type them in below.
          </p>
        </section>
      ) : null}

      <section className="grid gap-4" aria-labelledby={`${uid}-details-h`}>
        <h2 id={`${uid}-details-h`} className="text-lg font-bold">
          Details
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            name="vendorId"
            label="From"
            value={vendorId}
            onChange={(ev) => setVendorId(ev.target.value)}
            options={[{ value: "", label: vendors.length ? "Choose a repair shop…" : "—" }, ...vendors.map((x) => ({ value: x.id, label: x.label })), { value: "other", label: "Someone else (type the name)" }]}
            errors={e.vendorId}
          />
          {vendorId === "other" || vendorId === "" ? (
            <Field name="vendorName" label="Vendor name" defaultValue={v.vendorName} maxLength={120} errors={e.vendorName} placeholder="e.g. Midwest Tire & Lube" />
          ) : null}
          <Field name="invoiceNumber" label="Invoice number" hint="Optional, but it's the best duplicate check" defaultValue={v.invoiceNumber} maxLength={60} errors={e.invoiceNumber} />
          <SelectField
            name="category"
            label="Category"
            defaultValue={v.category ?? "repair"}
            options={EXPENSE_CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABELS[c] }))}
            errors={e.category}
          />
          <Field name="invoiceDate" label="Invoice date" type="date" required defaultValue={v.invoiceDate} errors={e.invoiceDate} />
          <Field name="dueOn" label="Due date" type="date" hint="Optional" defaultValue={v.dueOn} errors={e.dueOn} />
        </div>
      </section>

      <section className="grid gap-4" aria-labelledby={`${uid}-link-h`}>
        <h2 id={`${uid}-link-h`} className="text-lg font-bold">
          Link to
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            name="vehicleId"
            label="Vehicle"
            value={vehicleId}
            onChange={(ev) => {
              setVehicleId(ev.target.value);
              if (repairId && repairs.find((r) => r.id === repairId)?.vehicleId !== ev.target.value) setRepairId("");
            }}
            options={[{ value: "", label: "Not for one vehicle" }, ...vehicles.map((x) => ({ value: x.id, label: x.label }))]}
            errors={e.vehicleId}
          />
          <SelectField
            name="repairId"
            label="Repair"
            value={repairId}
            onChange={(ev) => pickRepair(ev.target.value)}
            options={[{ value: "", label: visibleRepairs.length ? "No repair" : "No repairs for this vehicle" }, ...visibleRepairs.map((x) => ({ value: x.id, label: x.label }))]}
            errors={e.repairId}
          />
        </div>
      </section>

      <section className="grid gap-4" aria-labelledby={`${uid}-amounts-h`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id={`${uid}-amounts-h`} className="text-lg font-bold">
            Amounts
          </h2>
          <label className="flex min-h-11 items-center gap-3 text-sm font-medium">
            <input type="checkbox" checked={itemized} onChange={(ev) => setItemized(ev.target.checked)} className="size-5 accent-[var(--primary)]" />
            Enter line by line
          </label>
        </div>

        {itemized ? (
          <div className="grid gap-3">
            {lines.map((l, i) => (
              <fieldset key={i} className="grid gap-3 rounded-xl border bg-card p-3 sm:grid-cols-[8rem_minmax(0,1fr)_6rem_8rem_auto] sm:items-end">
                <legend className="sr-only">Line {i + 1}</legend>
                <LineSelect id={`${uid}-k${i}`} label="Type" value={l.kind} onChange={(kind) => setLines(lines.map((x, j) => (j === i ? { ...x, kind } : x)))} />
                <LineInput id={`${uid}-d${i}`} label="Description" value={l.description} onChange={(description) => setLines(lines.map((x, j) => (j === i ? { ...x, description } : x)))} />
                <LineInput id={`${uid}-q${i}`} label="Qty" inputMode="decimal" value={l.quantity} onChange={(quantity) => setLines(lines.map((x, j) => (j === i ? { ...x, quantity } : x)))} />
                <LineInput id={`${uid}-p${i}`} label="Unit price ($)" inputMode="decimal" value={l.unitPrice} onChange={(unitPrice) => setLines(lines.map((x, j) => (j === i ? { ...x, unitPrice } : x)))} />
                <div className="flex items-center justify-between gap-2 sm:justify-end">
                  <span className="text-sm tabular-nums text-muted-foreground sm:hidden">{formatCents(lineTotal(l))}</span>
                  <Button type="button" variant="ghost" size="icon" className="size-11" disabled={lines.length === 1} onClick={() => setLines(lines.filter((_, j) => j !== i))} aria-label={`Remove line ${i + 1}`}>
                    <Trash2 aria-hidden />
                  </Button>
                </div>
              </fieldset>
            ))}
            {e.items ? <p className="text-sm font-medium text-destructive">{e.items[0]}</p> : null}
            <Button type="button" variant="outline" className="h-11 justify-self-start" onClick={() => setLines([...lines, { kind: "parts", description: "", quantity: "1", unitPrice: "" }])} disabled={lines.length >= 100}>
              <Plus aria-hidden /> Add line
            </Button>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field name="tax" label="Tax ($)" inputMode="decimal" value={amounts.tax} onChange={(ev) => setAmounts({ ...amounts, tax: ev.target.value })} errors={e.tax} />
            </div>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-4">
            {(["labor", "parts", "other", "tax"] as const).map((k) => (
              <Field
                key={k}
                name={k}
                label={`${k === "other" ? "Other / fees" : k[0].toUpperCase() + k.slice(1)} ($)`}
                inputMode="decimal"
                placeholder="0.00"
                value={amounts[k]}
                onChange={(ev) => setAmounts({ ...amounts, [k]: ev.target.value })}
                errors={e[k]}
              />
            ))}
          </div>
        )}
        <p className="flex items-baseline justify-between rounded-xl bg-muted px-4 py-3">
          <span className="font-medium">Total</span>
          <span className="text-2xl font-extrabold tabular-nums" aria-live="polite">
            {formatCents(total)}
          </span>
        </p>
      </section>

      {!invoiceId ? (
        <section className="grid gap-4" aria-labelledby={`${uid}-pay-h`}>
          <h2 id={`${uid}-pay-h`} className="text-lg font-bold">
            Payment
          </h2>
          <fieldset className="flex flex-wrap gap-2">
            <legend className="sr-only">Payment status</legend>
            {(["unpaid", "paid"] as const).map((s) => (
              <label key={s} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border bg-background px-4 has-[:checked]:border-primary has-[:checked]:bg-primary/5">
                <input type="radio" name="status" value={s} checked={status === s} onChange={() => setStatus(s)} className="size-5 accent-[var(--primary)]" />
                {s === "paid" ? "Already paid" : "Not paid yet"}
              </label>
            ))}
          </fieldset>
          {status === "paid" ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field name="paidOn" label="Paid on" type="date" defaultValue={v.paidOn} hint="Leave empty for today" errors={e.paidOn} />
            </div>
          ) : null}
        </section>
      ) : null}

      <Field name="notes" label="Notes" multiline maxLength={2000} defaultValue={v.notes} errors={e.notes} hint="Optional. Visible to owners, managers and accountants." />

      {warning ? (
        <div role="alert" className="grid gap-3 rounded-xl border border-warning/60 bg-warning/10 p-4">
          <p className="flex gap-2 text-sm font-medium">
            <AlertTriangle className="size-5 shrink-0 text-[oklch(0.45_0.12_70)] dark:text-warning" aria-hidden />
            {warning}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" className="h-11" onClick={(ev) => submit(ev as unknown as React.FormEvent<HTMLFormElement>, true)} disabled={Boolean(busy)}>
              It&apos;s a different bill, save it
            </Button>
            <Button type="button" variant="outline" className="h-11" onClick={() => setWarning(null)}>
              Let me check
            </Button>
          </div>
        </div>
      ) : null}
      <FormMessage state={state} />
      {duplicateId ? (
        <Link href={`/invoices/${duplicateId}`} className="text-sm font-medium text-primary underline underline-offset-4">
          Open the invoice that&apos;s already filed
        </Link>
      ) : null}

      <div className="flex flex-wrap gap-3">
        <Button type="submit" size="lg" className={cn("h-11 px-5 text-base")} disabled={Boolean(busy)}>
          {busy ? <Loader2 className="animate-spin" aria-hidden /> : null}
          {busy ?? (invoiceId ? "Save changes" : "Save invoice")}
        </Button>
        <Link href={cancelHref} className="inline-flex h-11 items-center rounded-lg px-4 text-base font-medium hover:bg-muted">
          Cancel
        </Link>
      </div>
    </form>
  );
}

function LineInput({ id, label, value, onChange, inputMode }: { id: string; label: string; value: string; onChange: (v: string) => void; inputMode?: "decimal" }) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        value={value}
        inputMode={inputMode}
        onChange={(ev) => onChange(ev.target.value)}
        className="h-11 w-full rounded-lg border border-input bg-background px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
      />
    </div>
  );
}

function LineSelect({ id, label, value, onChange }: { id: string; label: string; value: LineKind; onChange: (v: LineKind) => void }) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(ev) => onChange(ev.target.value as LineKind)}
        className="h-11 w-full rounded-lg border border-input bg-background px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
      >
        {(Object.keys(LINE_KIND_LABELS) as LineKind[]).map((k) => (
          <option key={k} value={k}>
            {LINE_KIND_LABELS[k]}
          </option>
        ))}
      </select>
    </div>
  );
}
