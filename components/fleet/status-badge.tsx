import { STATUS_LABELS, STATUS_TONE, type VehicleStatus } from "@/lib/fleet";
import { cn } from "@/lib/utils";

export function StatusBadge({ status, className }: { status: VehicleStatus; className?: string }) {
  return (
    <span className={cn("inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap", STATUS_TONE[status], className)}>
      {STATUS_LABELS[status]}
    </span>
  );
}
