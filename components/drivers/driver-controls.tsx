"use client";

import { useActionState, useState, useTransition } from "react";
import { Send } from "lucide-react";
import { toast } from "sonner";
import type { DriverInviteState } from "@/app/(dashboard)/drivers/actions";
import { CopyLink } from "@/components/team/invite-form";
import { SubmitButton } from "@/components/forms/submit-button";
import { Button } from "@/components/ui/button";

export function InviteDriverButton({ action }: { action: (prev: DriverInviteState) => Promise<DriverInviteState> }) {
  const [state, formAction] = useActionState(action, { ok: false });
  if (state.link)
    return (
      <div className="grid gap-2">
        <p className="text-sm font-medium">Send this link to the driver. It works once and expires in 7 days.</p>
        <CopyLink link={state.link} />
      </div>
    );
  return (
    <form action={formAction} className="grid gap-2">
      <SubmitButton pendingText="Creating…">
        <Send aria-hidden /> Invite to the driver app
      </SubmitButton>
      {state.message && !state.ok ? (
        <p role="alert" className="text-sm font-medium text-destructive">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}

export function DriverArchiveButton({ archived, onToggle }: { archived: boolean; onToggle: () => Promise<void> }) {
  const [confirming, setConfirming] = useState(false);
  const [pending, start] = useTransition();
  const run = () =>
    start(async () => {
      await onToggle();
      toast.success(archived ? "Driver restored" : "Driver archived");
      setConfirming(false);
    });
  if (archived || confirming)
    return (
      <div className="flex flex-wrap items-center gap-2">
        {!archived ? <span className="text-sm">Archive this driver? Their vehicle assignments end.</span> : null}
        <Button variant={archived ? "outline" : "destructive"} size="lg" className="h-11" onClick={run} disabled={pending}>
          {archived ? "Restore driver" : "Archive"}
        </Button>
        {!archived ? (
          <Button variant="ghost" size="lg" className="h-11" onClick={() => setConfirming(false)}>
            Cancel
          </Button>
        ) : null}
      </div>
    );
  return (
    <Button variant="outline" size="lg" className="h-11" onClick={() => setConfirming(true)}>
      Archive driver
    </Button>
  );
}
