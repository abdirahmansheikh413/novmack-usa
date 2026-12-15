"use client";

import { useActionState, useState } from "react";
import { Check, Copy } from "lucide-react";
import { createInvite, type InviteState } from "@/app/(dashboard)/settings/team/actions";
import { Field, FormMessage, SelectField } from "@/components/forms/field";
import { SubmitButton } from "@/components/forms/submit-button";
import { Button } from "@/components/ui/button";

const ROLE_OPTIONS = [
  { value: "driver", label: "Driver" },
  { value: "manager", label: "Fleet manager" },
  { value: "accountant", label: "Accountant" },
];

export function CopyLink({ link }: { link: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      <input readOnly value={link} aria-label="Invitation link" className="h-11 min-w-0 flex-1 rounded-lg border bg-muted px-3 font-mono text-sm" onFocus={(e) => e.currentTarget.select()} />
      <Button
        type="button"
        size="lg"
        variant="outline"
        className="h-11"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(link);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          } catch {
            /* the field stays selectable for manual copy */
          }
        }}
      >
        {copied ? <Check /> : <Copy />} {copied ? "Copied" : "Copy link"}
      </Button>
    </div>
  );
}

export function InviteForm() {
  const [state, action] = useActionState<InviteState, FormData>(createInvite, { ok: false });
  const e = state.fieldErrors ?? {};
  return (
    <div className="grid gap-4">
      <form action={action} className="grid items-start gap-4 sm:grid-cols-[2fr_1fr_auto]" noValidate key={state.link ?? "form"}>
        <Field name="email" label="Email" type="email" autoComplete="off" required defaultValue={state.ok ? "" : state.values?.email} errors={e.email} />
        <SelectField name="role" label="Role" options={ROLE_OPTIONS} defaultValue={state.ok ? "driver" : (state.values?.role ?? "driver")} errors={e.role} />
        <SubmitButton pendingText="Creating…" className="sm:mt-[26px]">
          Create invitation
        </SubmitButton>
      </form>
      <FormMessage state={state} />
      {state.link ? (
        <div className="grid gap-2 rounded-xl border border-primary/30 bg-primary/5 p-4">
          <p className="text-sm font-medium">Send this link to them. It works once and expires in 7 days.</p>
          <CopyLink link={state.link} />
          <p className="text-sm text-muted-foreground">This is the only time the link is shown. If it&apos;s lost, revoke the invitation and create a new one.</p>
        </div>
      ) : null}
    </div>
  );
}
