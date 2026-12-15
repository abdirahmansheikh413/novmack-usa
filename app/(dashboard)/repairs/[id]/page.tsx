import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowLeft, Camera, MessageSquare } from "lucide-react";
import { requireCapability } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { signedUrls } from "@/lib/services/documents";
import { formatCents } from "@/lib/money";
import { PRIORITY_LABELS, PRIORITY_TONE, REPAIR_STATUS_LABELS, REPAIR_STATUSES, repairNumber, type RepairStatus } from "@/lib/repairs";
import { RepairStatusBadge } from "@/components/repairs/repair-status-badge";
import { InvoiceStatusBadge } from "@/components/invoices/invoice-status-badge";
import { can } from "@/lib/auth/permissions";
import { AddPhotos, ApprovalForm, CommentForm, DetailsForm, StepButtons } from "@/components/repairs/workflow-controls";
import { cn } from "@/lib/utils";
import { addComment, cancelRepair, decideRepair, moveRepair, updateRepairDetails } from "../actions";

export const metadata: Metadata = { title: "Repair" };

const when = (iso: string) => new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

type Activity = { id: number; event: string; from_status: RepairStatus | null; to_status: RepairStatus | null; data: Record<string, unknown>; at: string; actor_id: string | null };

function describe(a: Activity): string {
  const d = a.data ?? {};
  switch (a.event) {
    case "reported":
      return `reported the problem (${PRIORITY_LABELS[(d.priority as keyof typeof PRIORITY_LABELS) ?? "normal"]} priority)`;
    case "status":
      return `moved it to ${REPAIR_STATUS_LABELS[a.to_status!].toLowerCase()}`;
    case "approval":
      return d.decision === "approved"
        ? `approved it${d.cents !== null && d.cents !== undefined ? ` up to ${formatCents(d.cents as number)}` : ""}${d.note ? `: “${d.note}”` : ""}`
        : `sent it back for review: “${d.note}”`;
    case "vendor":
      return d.vendor ? `assigned ${d.vendor}` : "removed the repair shop";
    case "estimate":
      return d.cents === null ? "cleared the estimate" : `set the estimate to ${formatCents(d.cents as number)}`;
    case "actual_cost":
      return d.cents === null ? "cleared the final cost" : `recorded the final cost: ${formatCents(d.cents as number)}`;
    case "photo":
      return "added a photo";
    default:
      return "";
  }
}

export default async function RepairPage({ params }: { params: Promise<{ id: string }> }) {
  const { membership } = await requireCapability("repairs.manage");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const supabase = await createClient();
  const { data: r } = await supabase
    .from("repair_requests")
    .select("*, vehicles(id, unit_number, make, model, year, status), vendors(name, phone), profiles!repair_requests_reported_by_user_fkey(full_name)")
    .eq("id", id)
    .maybeSingle();
  if (!r) notFound();

  const [{ data: activity }, { data: photos }, { data: vendors }, { data: invoices }] = await Promise.all([
    supabase.from("repair_activity").select("id, event, from_status, to_status, data, at, actor_id").eq("repair_request_id", id).order("at").order("id"),
    supabase.from("documents").select("id, path, file_name").eq("repair_request_id", id).is("archived_at", null).order("created_at"),
    supabase.from("vendors").select("id, name").eq("organization_id", membership.organizationId).is("archived_at", null).order("name"),
    supabase.from("invoices").select("id, vendor_name, invoice_number, invoice_date, total_cents, status").eq("repair_request_id", id).order("invoice_date"),
  ]);
  const invoiced = (invoices ?? []).filter((i) => i.status !== "void").reduce((t, i) => t + (i.total_cents ?? 0), 0);
  const actorIds = [...new Set((activity ?? []).map((a) => a.actor_id).filter(Boolean))] as string[];
  const { data: actors } = actorIds.length ? await supabase.from("profiles").select("id, full_name").in("id", actorIds) : { data: [] };
  const name = new Map((actors ?? []).map((a) => [a.id, a.full_name ?? "Someone"]));
  const urls = await signedUrls((photos ?? []).map((p) => p.path));
  const closed = r.status === "completed" || r.status === "cancelled";
  const canInvoice = can(membership.role, "invoices.write");
  const pathIndex = REPAIR_STATUSES.indexOf(r.status);

  return (
    <div className="mx-auto grid max-w-5xl grid-cols-[minmax(0,1fr)] gap-6">
      <div>
        <Link href="/repairs" className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden /> Repairs
        </Link>
        <p className="text-sm text-muted-foreground">
          {repairNumber(r.number)} · reported by {r.profiles?.full_name ?? "a team member"} · {when(r.created_at)}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-extrabold">{r.title}</h1>
          <RepairStatusBadge status={r.status} />
        </div>
        <p className="mt-1">
          <Link href={`/fleet/${r.vehicle_id}?tab=repairs`} className="font-medium text-primary hover:underline">
            Unit {r.vehicles?.unit_number} · {r.vehicles?.year} {r.vehicles?.make} {r.vehicles?.model}
          </Link>
          <span className={cn("ml-2", PRIORITY_TONE[r.priority])}>{PRIORITY_LABELS[r.priority]} priority</span>
        </p>
      </div>

      {r.priority === "critical" && !closed ? (
        <p role="note" className="flex gap-2 rounded-xl bg-destructive/10 p-4 font-medium text-[oklch(0.45_0.18_27)] dark:text-[oklch(0.8_0.12_22)]">
          <AlertTriangle className="size-5 shrink-0" aria-hidden /> Reported as unsafe to drive. Consider marking Unit {r.vehicles?.unit_number} out of service.
        </p>
      ) : null}

      {/* Progress through the workflow */}
      {r.status !== "cancelled" ? (
        <ol className="grid grid-cols-3 gap-2 sm:grid-cols-6" aria-label="Repair progress">
          {REPAIR_STATUSES.filter((s) => s !== "cancelled").map((s, i) => (
            <li
              key={s}
              aria-current={s === r.status ? "step" : undefined}
              className={cn(
                "rounded-lg border px-2 py-2 text-center text-xs font-medium",
                i < pathIndex && "border-success/40 bg-success/10",
                s === r.status && "border-primary bg-primary/10 text-primary",
                i > pathIndex && "text-muted-foreground",
              )}
            >
              {REPAIR_STATUS_LABELS[s]}
            </li>
          ))}
        </ol>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
        <div className="grid content-start gap-6">
          <section aria-labelledby="problem" className="rounded-2xl border bg-card p-6">
            <h2 id="problem" className="mb-2 text-lg font-bold">
              Problem
            </h2>
            <p className="whitespace-pre-wrap">{r.description}</p>
            {photos?.length ? (
              <ul className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4" aria-label="Photos">
                {photos.map((p) =>
                  urls[p.path] ? (
                    <li key={p.id}>
                      <a href={`/api/documents/${p.id}`} target="_blank" rel="noopener">
                        {/* eslint-disable-next-line @next/next/no-img-element -- signed, expiring URL */}
                        <img src={urls[p.path]} alt={p.file_name} className="aspect-square w-full rounded-lg object-cover" />
                      </a>
                    </li>
                  ) : null,
                )}
              </ul>
            ) : null}
            {!closed ? (
              <details className="mt-4">
                <summary className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium text-primary">
                  <Camera className="size-4" aria-hidden /> Add photos
                </summary>
                <div className="mt-2">
                  <AddPhotos repairId={r.id} />
                </div>
              </details>
            ) : null}
          </section>

          <section aria-labelledby="next" className="rounded-2xl border bg-card p-6">
            <h2 id="next" className="mb-1 text-lg font-bold">
              {closed ? "Repair closed" : r.status === "awaiting_approval" ? "Approval" : "Next step"}
            </h2>
            {r.status === "awaiting_approval" ? (
              <>
                <p className="mb-4 text-sm text-muted-foreground">Approve the work (optionally up to an amount), or send it back for review with a note.</p>
                <ApprovalForm action={decideRepair.bind(null, r.id)} estimateCents={r.estimated_cost_cents} />
                <div className="mt-4 border-t pt-4">
                  <StepButtons status={r.status} move={moveRepair.bind(null, r.id)} cancel={cancelRepair.bind(null, r.id)} />
                </div>
              </>
            ) : closed ? (
              <p className="text-muted-foreground">
                {r.status === "completed" ? `Completed ${when(r.completed_at!)}.` : `Cancelled ${when(r.cancelled_at!)}.`} You can still record the final cost below.
              </p>
            ) : (
              <>
                <p className="mb-4 text-sm text-muted-foreground">
                  {r.status === "reported" && "Review the report, assign a repair shop and add an estimate."}
                  {r.status === "under_review" && "When the estimate is ready, request approval."}
                  {r.status === "approved" && "Start the repair when the truck is at the shop. The vehicle will show as under repair."}
                  {r.status === "in_progress" && "Mark it completed when the truck is back. Its status returns to active."}
                </p>
                <StepButtons status={r.status} move={moveRepair.bind(null, r.id)} cancel={cancelRepair.bind(null, r.id)} />
              </>
            )}
          </section>

          <section aria-labelledby="timeline" className="rounded-2xl border bg-card p-6">
            <h2 id="timeline" className="mb-4 text-lg font-bold">
              Activity
            </h2>
            <ol className="grid gap-4 border-l pl-5">
              {(activity as Activity[] | null)?.map((a) => (
                <li key={a.id} className="relative">
                  <span className={cn("absolute top-1.5 -left-[25px] size-2.5 rounded-full", a.event === "comment" ? "bg-muted-foreground" : "bg-primary")} aria-hidden />
                  {a.event === "comment" ? (
                    <div className="rounded-xl bg-muted p-3">
                      <p className="text-sm font-medium">
                        <MessageSquare className="mr-1 inline size-3.5" aria-hidden />
                        {a.actor_id ? name.get(a.actor_id) : "Someone"}
                      </p>
                      <p className="whitespace-pre-wrap">{String(a.data?.text ?? "")}</p>
                    </div>
                  ) : (
                    <p>
                      <span className="font-medium">{a.actor_id ? name.get(a.actor_id) ?? "Someone" : "System"}</span> {describe(a)}
                    </p>
                  )}
                  <time dateTime={a.at} className="text-xs text-muted-foreground">
                    {when(a.at)}
                  </time>
                </li>
              ))}
            </ol>
            <div className="mt-6 border-t pt-4">
              <CommentForm action={addComment.bind(null, r.id)} />
            </div>
          </section>
        </div>

        <aside className="grid content-start gap-6">
          <section aria-labelledby="details" className="rounded-2xl border bg-card p-6">
            <h2 id="details" className="mb-4 text-lg font-bold">
              Shop and cost
            </h2>
            <dl className="mb-5 grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-muted-foreground">Estimate</dt>
                <dd className="font-semibold tabular-nums">{formatCents(r.estimated_cost_cents)}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Final cost</dt>
                <dd className="font-semibold tabular-nums">{formatCents(r.actual_cost_cents)}</dd>
              </div>
              {r.vendors ? (
                <div className="col-span-2">
                  <dt className="text-muted-foreground">Shop</dt>
                  <dd className="font-semibold">
                    {r.vendors.name}
                    {r.vendors.phone ? (
                      <a href={`tel:${r.vendors.phone}`} className="ml-2 font-normal text-primary hover:underline">
                        {r.vendors.phone}
                      </a>
                    ) : null}
                  </dd>
                </div>
              ) : null}
            </dl>
            {vendors?.length === 0 && !closed ? (
              <p className="mb-4 text-sm text-muted-foreground">
                No repair shops yet.{" "}
                <Link href="/repairs/shops" className="font-medium text-primary hover:underline">
                  Add one
                </Link>
              </p>
            ) : null}
            <DetailsForm
              action={updateRepairDetails.bind(null, r.id)}
              vendors={vendors ?? []}
              closed={closed}
              defaults={{ vendorId: r.vendor_id ?? "", estimated: r.estimated_cost_cents, actual: r.actual_cost_cents, priority: r.priority }}
            />
          </section>
          <section aria-labelledby="repair-invoices" className="rounded-2xl border bg-card p-6">
            <h2 id="repair-invoices" className="text-lg font-bold">
              Invoices
            </h2>
            {invoices?.length ? (
              <>
                <ul className="mt-3 grid gap-2">
                  {invoices.map((i) => (
                    <li key={i.id}>
                      <Link href={`/invoices/${i.id}`} className="flex items-center justify-between gap-3 text-sm hover:underline">
                        <span className="min-w-0 truncate">
                          {i.vendor_name}
                          {i.invoice_number ? ` #${i.invoice_number}` : ""}
                        </span>
                        <span className="flex shrink-0 items-center gap-2">
                          <span className="tabular-nums">{formatCents(i.total_cents)}</span>
                          <InvoiceStatusBadge status={i.status} />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-sm text-muted-foreground">Invoiced: {formatCents(invoiced)} (void invoices excluded)</p>
              </>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">No invoice linked yet.</p>
            )}
            {canInvoice ? (
              <Link href={`/invoices/new?repair=${r.id}`} className="mt-4 inline-flex min-h-11 items-center text-sm font-semibold text-primary hover:underline">
                Add the invoice for this repair
              </Link>
            ) : null}
          </section>
        </aside>
      </div>
    </div>
  );
}
