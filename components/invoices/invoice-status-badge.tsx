import { STATUS_LABELS, STATUS_TONE, type InvoiceStatus } from "@/lib/invoices";
import { cn } from "@/lib/utils";

export function InvoiceStatusBadge({ status, className }: { status: InvoiceStatus; className?: string }) {
  return <span className={cn("inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap", STATUS_TONE[status], className)}>{STATUS_LABELS[status]}</span>;
}
