"use client";

import { useActionState } from "react";
import { toast } from "sonner";
import Link from "next/link";
import { Check } from "lucide-react";
import { initialFormState, type FormState } from "@/lib/forms";
import { centsToInput } from "@/lib/money";
import { Button } from "@/components/ui/button";

/**
 * Approve a repair for its estimate straight from the home page. Sending it back needs a reason,
 * so that happens on the repair page. The server action re-checks the role and the repair's state.
 */
export function QuickApprove({ repairId, label, estimateCents, action }: { repairId: string; label: string; estimateCents: number | null; action: (prev: FormState, fd: FormData) => Promise<FormState> }) {
  // The approved repair leaves the list as soon as the page refreshes, so confirm with a toast
  // (shown by the app's Toaster) rather than text inside this row.
  const [state, formAction, pending] = useActionState(async (prev: FormState, fd: FormData) => {
    const result = await action(prev, fd);
    if (result.ok) toast.success(result.message ?? "Repair approved.");
    return result;
  }, initialFormState);
  if (state.ok) {
    return (
      <p role="status" className="text-sm font-medium text-[oklch(0.42_0.12_155)] dark:text-success">
        {state.message}
      </p>
    );
  }
  return (
    <form action={formAction} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="decision" value="approved" />
      <input type="hidden" name="amount" value={centsToInput(estimateCents)} />
      <Button type="submit" size="sm" className="h-10 px-4" disabled={pending} aria-label={`Approve ${label}`}>
        <Check aria-hidden /> {pending ? "Approving…" : "Approve"}
      </Button>
      <Button asChild size="sm" variant="outline" className="h-10 px-4">
        <Link href={`/repairs/${repairId}`} aria-label={`Review ${label}`}>
          Review
        </Link>
      </Button>
      {state.message ? (
        <p role="alert" className="w-full text-sm text-destructive">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
