"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { withdrawRepair } from "@/app/driver/actions";
import { Button } from "@/components/ui/button";

export function WithdrawButton({ repairId }: { repairId: string }) {
  const [confirming, setConfirming] = useState(false);
  const [pending, start] = useTransition();
  if (!confirming)
    return (
      <Button variant="ghost" size="lg" className="h-11 text-destructive" onClick={() => setConfirming(true)}>
        Withdraw this report
      </Button>
    );
  return (
    <div className="grid gap-2 rounded-xl border p-3">
      <p className="text-sm">Withdraw it? Your manager will see it as closed.</p>
      <div className="flex gap-2">
        <Button
          variant="destructive"
          size="lg"
          className="h-11 flex-1"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await withdrawRepair(repairId);
              if (r.error) toast.error(r.error);
              else toast.success("Report withdrawn");
              setConfirming(false);
            })
          }
        >
          Withdraw
        </Button>
        <Button variant="outline" size="lg" className="h-11 flex-1" onClick={() => setConfirming(false)}>
          Keep it
        </Button>
      </div>
    </div>
  );
}
