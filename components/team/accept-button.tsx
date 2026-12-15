"use client";

import { useActionState } from "react";
import type { AcceptState } from "@/app/invite/actions";
import { SubmitButton } from "@/components/forms/submit-button";

export function AcceptButton({ action, label = "Accept invitation" }: { action: (prev: AcceptState) => Promise<AcceptState>; label?: string }) {
  const [state, formAction] = useActionState(action, {});
  return (
    <form action={formAction} className="grid gap-3">
      {state.error ? (
        <p role="alert" className="rounded-lg bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive">
          {state.error}
        </p>
      ) : null}
      <SubmitButton pendingText="Joining…">{label}</SubmitButton>
    </form>
  );
}
