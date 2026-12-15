import { REPAIR_STATUS_LABELS, REPAIR_STATUS_TONE, type RepairStatus } from "@/lib/repairs";
import { cn } from "@/lib/utils";

export function RepairStatusBadge({ status, label, className }: { status: RepairStatus; label?: string; className?: string }) {
  return (
    <span className={cn("inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap", REPAIR_STATUS_TONE[status], className)}>
      {label ?? REPAIR_STATUS_LABELS[status]}
    </span>
  );
}
