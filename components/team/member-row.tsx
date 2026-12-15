"use client";

import { useTransition, useState } from "react";
import { toast } from "sonner";
import { changeRole, removeMember } from "@/app/(dashboard)/settings/team/actions";
import { Button } from "@/components/ui/button";
import { ROLE_LABELS, ROLES } from "@/lib/auth/permissions";

export function MemberControls({ membershipId, role, isSelf }: { membershipId: string; role: string; isSelf: boolean }) {
  const [pending, start] = useTransition();
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="sr-only" htmlFor={`role-${membershipId}`}>
        Role
      </label>
      <select
        id={`role-${membershipId}`}
        defaultValue={role}
        disabled={pending}
        onChange={(e) =>
          start(async () => {
            const r = await changeRole(membershipId, e.target.value);
            if (r.error) {
              toast.error(r.error);
              e.target.value = role;
            } else toast.success("Role updated");
          })
        }
        className="h-10 rounded-lg border border-input bg-background px-2 text-sm dark:bg-input/30"
      >
        {ROLES.map((r) => (
          <option key={r} value={r}>
            {ROLE_LABELS[r]}
          </option>
        ))}
      </select>
      {confirming ? (
        <>
          <Button
            variant="destructive"
            size="lg"
            className="h-10"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await removeMember(membershipId);
                if (r.error) toast.error(r.error);
                else toast.success("Member removed");
                setConfirming(false);
              })
            }
          >
            Confirm remove
          </Button>
          <Button variant="ghost" size="lg" className="h-10" onClick={() => setConfirming(false)}>
            Cancel
          </Button>
        </>
      ) : (
        <Button variant="ghost" size="lg" className="h-10 text-destructive" onClick={() => setConfirming(true)}>
          {isSelf ? "Leave" : "Remove"}
        </Button>
      )}
    </div>
  );
}
