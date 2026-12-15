"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { initialFormState, type FormState } from "@/lib/forms";
import { Field, FormMessage } from "@/components/forms/field";
import { SubmitButton } from "@/components/forms/submit-button";
import { Button } from "@/components/ui/button";

type Action = (prev: FormState, fd: FormData) => Promise<FormState>;

function useToastOnSuccess(state: FormState, text: string, after?: () => void) {
  useEffect(() => {
    if (state.ok) {
      toast.success(text);
      after?.();
    }
  }, [state, text, after]);
}

/** Paid / unpaid. Marking paid asks for the date it was paid. */
export function PaymentControls({ status, today, markPaid, markUnpaid }: { status: "paid" | "unpaid"; today: string; markPaid: Action; markUnpaid: () => Promise<FormState> }) {
  const [state, action] = useActionState(markPaid, initialFormState);
  const [pending, start] = useTransition();
  useToastOnSuccess(state, "Marked as paid");
  if (status === "paid") {
    return (
      <Button
        variant="outline"
        size="lg"
        className="h-11"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await markUnpaid();
            if (r.ok) toast.success("Marked as unpaid");
            else toast.error(r.message ?? "Couldn't update");
          })
        }
      >
        Mark as unpaid
      </Button>
    );
  }
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-[12rem_auto] sm:items-end">
      <Field name="paidOn" idPrefix="pay-" label="Paid on" type="date" defaultValue={today} max={today} errors={state.fieldErrors?.paidOn} />
      <SubmitButton pendingText="Saving…">Mark as paid</SubmitButton>
      {!state.ok ? <FormMessage state={state} /> : null}
    </form>
  );
}

export function VoidControl({ voidInvoice }: { voidInvoice: Action }) {
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState(voidInvoice, initialFormState);
  useToastOnSuccess(state, "Invoice voided");
  if (!open) {
    return (
      <Button variant="ghost" size="lg" className="h-11 text-destructive hover:text-destructive" onClick={() => setOpen(true)}>
        Void invoice…
      </Button>
    );
  }
  return (
    <form action={action} className="grid gap-3 rounded-xl border border-destructive/40 p-4">
      <p className="text-sm">
        Voiding keeps the invoice and its file for your records but removes it from expense totals. It can&apos;t be undone; enter it again if needed.
      </p>
      <Field name="reason" idPrefix="void-" label="Why is it being voided?" maxLength={500} required errors={state.fieldErrors?.reason} placeholder="e.g. Entered twice, shop sent a corrected invoice" />
      {!state.ok ? <FormMessage state={state} /> : null}
      <div className="flex flex-wrap gap-2">
        <SubmitButton pendingText="Voiding…" className="bg-destructive text-white hover:bg-destructive/90">
          Void invoice
        </SubmitButton>
        <Button type="button" variant="outline" size="lg" className="h-11" onClick={() => setOpen(false)}>
          Keep it
        </Button>
      </div>
    </form>
  );
}

export function ReviewButton({ markReviewed }: { markReviewed: () => Promise<FormState> }) {
  const [pending, start] = useTransition();
  return (
    <Button
      size="lg"
      className="h-11"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await markReviewed();
          if (r.ok) toast.success("Receipt reviewed");
          else toast.error(r.message ?? "Couldn't update");
        })
      }
    >
      Mark as reviewed
    </Button>
  );
}
