"use client";

import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function DashboardError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto grid max-w-lg place-items-center py-16 text-center">
      <div className="grid size-14 place-items-center rounded-2xl bg-destructive/10 text-destructive">
        <AlertTriangle className="size-7" aria-hidden />
      </div>
      <h1 className="mt-5 text-2xl font-extrabold">Something went wrong</h1>
      <p className="mt-2 text-muted-foreground">
        We couldn&apos;t load this page. Try again, and contact support if it keeps happening.
      </p>
      <Button onClick={reset} size="lg" className="mt-6 h-11 px-5">
        Try again
      </Button>
      {error.digest ? <p className="mt-4 text-xs text-muted-foreground">Reference: {error.digest}</p> : null}
    </div>
  );
}
