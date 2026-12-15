"use client";

import { useTransition } from "react";
import { X } from "lucide-react";
import { toast } from "sonner";
import { archiveDocument } from "@/app/(dashboard)/documents/actions";

export function ArchiveDocumentButton({ id, name }: { id: string; name: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      aria-label={`Remove ${name}`}
      title="Remove"
      onClick={() =>
        start(async () => {
          await archiveDocument(id);
          toast.success("File removed");
        })
      }
      className="grid size-11 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
    >
      <X className="size-4" aria-hidden />
    </button>
  );
}
