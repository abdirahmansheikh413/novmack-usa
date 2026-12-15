import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCircle2, Circle } from "lucide-react";
import { requireMembership } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { signedUrls } from "@/lib/services/documents";
import { DRIVER_STATUS_COPY, DRIVER_PRIORITY_OPTIONS, repairNumber, type RepairStatus } from "@/lib/repairs";
import { RepairStatusBadge } from "@/components/repairs/repair-status-badge";
import { WithdrawButton } from "@/components/repairs/withdraw-button";

export const metadata: Metadata = { title: "My report" };

const when = (iso: string) => new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const PATH: RepairStatus[] = ["reported", "under_review", "awaiting_approval", "approved", "in_progress", "completed"];

export default async function DriverRepairPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ sent?: string; photos_failed?: string }> }) {
  await requireMembership();
  const { id } = await params;
  const sp = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.rpc("my_repair_requests");
  const r = data?.find((x) => x.id === id);
  if (!r) notFound();
  const timeline = (r.timeline as { status: RepairStatus; at: string }[]) ?? [];
  const reachedAt = new Map(timeline.map((t) => [t.status, t.at]));
  const { data: photos } = await supabase.from("documents").select("id, path, file_name").eq("repair_request_id", id).is("archived_at", null);
  const urls = await signedUrls((photos ?? []).map((p) => p.path));
  const steps = r.status === "cancelled" ? [...PATH.filter((s) => reachedAt.has(s)), "cancelled" as RepairStatus] : PATH;

  return (
    <>
      <Link href="/driver" className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-muted-foreground">
        <ArrowLeft className="size-4" aria-hidden /> My truck
      </Link>
      {sp.sent ? (
        <p role="status" className="-mt-2 rounded-xl bg-success/12 p-4 font-medium text-[oklch(0.42_0.12_155)] dark:text-success">
          Report sent to your fleet manager.
        </p>
      ) : null}
      {sp.photos_failed ? (
        <p role="alert" className="-mt-2 rounded-xl bg-destructive/10 p-4 font-medium text-destructive">
          Your report was sent, but {sp.photos_failed} photo(s) didn&apos;t upload. You can try again below.
        </p>
      ) : null}
      <section className="grid gap-3 rounded-2xl border bg-card p-5" aria-labelledby="title">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm text-muted-foreground">
              {repairNumber(r.number)} · Unit {r.unit_number}
            </p>
            <h1 id="title" className="text-xl font-extrabold">
              {r.title}
            </h1>
          </div>
          <RepairStatusBadge status={r.status} />
        </div>
        <p className="font-medium">{DRIVER_STATUS_COPY[r.status]}</p>
        <p className="text-sm text-muted-foreground">Urgency: {DRIVER_PRIORITY_OPTIONS.find((o) => o.value === r.priority)?.label}</p>
        <p className="whitespace-pre-wrap">{r.description}</p>
        {photos?.length ? (
          <ul className="grid grid-cols-3 gap-2" aria-label="Photos">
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
      </section>

      <section className="rounded-2xl border bg-card p-5" aria-labelledby="progress">
        <h2 id="progress" className="mb-3 font-bold">
          Progress
        </h2>
        <ol className="grid gap-3">
          {steps.map((s) => {
            const at = reachedAt.get(s);
            return (
              <li key={s} className="flex items-start gap-3">
                {at ? <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" aria-label="Done" /> : <Circle className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-label="Not yet" />}
                <div>
                  <p className={at ? "font-medium" : "text-muted-foreground"}>{DRIVER_STATUS_COPY[s]}</p>
                  {at ? <p className="text-sm text-muted-foreground">{when(at)}</p> : null}
                </div>
              </li>
            );
          })}
        </ol>
      </section>
      {r.status === "reported" ? <WithdrawButton repairId={r.id} /> : null}
    </>
  );
}
