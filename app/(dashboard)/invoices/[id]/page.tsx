import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download, FileText, Pencil, Receipt } from "lucide-react";
import { requireCapability } from "@/lib/auth/guards";
import { can } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { signedUrls } from "@/lib/services/documents";
import { CATEGORY_LABELS, LINE_KIND_LABELS, dueLabel, shortDate, type LineKind } from "@/lib/invoices";
import { todayISO } from "@/lib/maintenance";
import { formatCents } from "@/lib/money";
import { repairNumber } from "@/lib/repairs";
import { InvoiceStatusBadge } from "@/components/invoices/invoice-status-badge";
import { PaymentControls, ReviewButton, VoidControl } from "@/components/invoices/invoice-controls";
import { buttonVariants } from "@/components/ui/button";
import { markPaid, markReviewed, markUnpaid, voidInvoice } from "../actions";

export const metadata: Metadata = { title: "Invoice" };

const when = (iso: string) => new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });

export default async function InvoicePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  const { membership } = await requireCapability("invoices.read");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const supabase = await createClient();
  const { data: inv } = await supabase
    .from("invoices")
    .select("*, vehicles(id, unit_number, make, model), repair_requests(id, number, title, status), vendors(id, name, phone), documents(id, path, file_name, mime_type, size_bytes)")
    .eq("id", id)
    .eq("organization_id", membership.organizationId)
    .maybeSingle();
  if (!inv) notFound();

  const [{ data: lines }, { data: people }] = await Promise.all([
    supabase.from("invoice_line_items").select("id, kind, description, quantity, unit_price_cents, amount_cents").eq("invoice_id", id).order("position"),
    supabase.from("profiles").select("id, full_name").in("id", [inv.created_by, inv.reviewed_by, inv.submitted_by].filter(Boolean) as string[]),
  ]);
  const name = (uid: string | null) => (uid ? (people ?? []).find((p) => p.id === uid)?.full_name ?? "a team member" : null);
  const doc = inv.documents;
  const url = doc ? (await signedUrls([doc.path]))[doc.path] : null;
  const isImage = doc?.mime_type.startsWith("image/");
  const writable = can(membership.role, "invoices.write") && inv.status !== "void";
  const today = todayISO();
  const due = dueLabel(inv.status, inv.due_on, today);
  const { saved } = await searchParams;

  const rows: [string, number][] = [
    ["Labor", inv.labor_cents],
    ["Parts", inv.parts_cents],
    ["Other / fees", inv.other_cents],
    ["Tax", inv.tax_cents],
  ];

  return (
    <div className="mx-auto grid max-w-5xl grid-cols-[minmax(0,1fr)] gap-6">
      <div>
        <Link href="/invoices" className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden /> Invoice Cloud
        </Link>
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
          {inv.kind === "receipt" ? <Receipt className="size-4" aria-hidden /> : <FileText className="size-4" aria-hidden />}
          {inv.kind === "receipt" ? `Receipt sent by ${name(inv.submitted_by)}` : "Invoice"} · {CATEGORY_LABELS[inv.category]} · added {when(inv.created_at)}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-extrabold">
            {inv.vendor_name}
            {inv.invoice_number ? <span className="font-semibold text-muted-foreground"> #{inv.invoice_number}</span> : null}
          </h1>
          <InvoiceStatusBadge status={inv.status} />
        </div>
      </div>

      {saved ? (
        <p role="status" className="rounded-lg bg-success/12 px-4 py-3 text-sm font-medium text-[oklch(0.42_0.12_155)] dark:text-success">
          Invoice saved.
        </p>
      ) : null}
      {inv.status === "void" ? (
        <p className="rounded-xl border bg-muted px-4 py-3 text-sm">
          <strong>Void</strong> since {when(inv.voided_at!)}: {inv.void_reason}. It isn&apos;t counted in expenses.
        </p>
      ) : null}
      {inv.needs_review && inv.status !== "void" ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/40 bg-primary/5 p-4">
          <p className="text-sm">
            <strong>Driver receipt waiting for review.</strong> Check the photo matches the amount, date and category, edit if needed, then mark it reviewed.
          </p>
          {writable ? <ReviewButton markReviewed={markReviewed.bind(null, inv.id)} /> : null}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="grid content-start gap-6">
          <section className="rounded-2xl border bg-card p-5 sm:p-6" aria-labelledby="amounts-h">
            <h2 id="amounts-h" className="text-lg font-bold">
              Amounts
            </h2>
            {lines?.length ? (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[32rem] text-sm">
                  <caption className="sr-only">Line items</caption>
                  <thead>
                    <tr className="border-b text-left text-muted-foreground">
                      <th scope="col" className="py-2 pr-3 font-medium">
                        Description
                      </th>
                      <th scope="col" className="py-2 pr-3 font-medium">
                        Type
                      </th>
                      <th scope="col" className="py-2 pr-3 text-right font-medium">
                        Qty
                      </th>
                      <th scope="col" className="py-2 pr-3 text-right font-medium">
                        Unit price
                      </th>
                      <th scope="col" className="py-2 text-right font-medium">
                        Amount
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {lines.map((l) => (
                      <tr key={l.id} className="border-b last:border-0">
                        <td className="py-2 pr-3">{l.description}</td>
                        <td className="py-2 pr-3">{LINE_KIND_LABELS[l.kind as LineKind]}</td>
                        <td className="py-2 pr-3 text-right tabular-nums">{Number(l.quantity)}</td>
                        <td className="py-2 pr-3 text-right tabular-nums">{formatCents(l.unit_price_cents)}</td>
                        <td className="py-2 text-right tabular-nums">{formatCents(l.amount_cents)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
            <dl className="mt-4 grid gap-2">
              {rows.map(([label, cents]) => (
                <div key={label} className="flex justify-between gap-4 text-sm">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="tabular-nums">{formatCents(cents)}</dd>
                </div>
              ))}
              <div className="mt-1 flex justify-between gap-4 border-t pt-3">
                <dt className="font-semibold">Total</dt>
                <dd className="text-2xl font-extrabold tabular-nums">{formatCents(inv.total_cents)}</dd>
              </div>
            </dl>
          </section>

          <section className="rounded-2xl border bg-card p-5 sm:p-6" aria-labelledby="file-h">
            <h2 id="file-h" className="text-lg font-bold">
              Original file
            </h2>
            {doc && url ? (
              <div className="mt-4 grid gap-3">
                {isImage ? (
                  // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL from private storage
                  <img src={url} alt={`Original: ${doc.file_name}`} className="max-h-[36rem] w-full rounded-xl border object-contain" />
                ) : (
                  <p className="flex items-center gap-2 text-sm">
                    <FileText className="size-5 text-muted-foreground" aria-hidden /> {doc.file_name} · {(doc.size_bytes / 1024 / 1024).toFixed(1)} MB
                  </p>
                )}
                <a href={`/api/documents/${doc.id}`} target="_blank" rel="noopener" className={buttonVariants({ variant: "outline", size: "lg", className: "h-11 justify-self-start" })}>
                  <Download aria-hidden /> Open original
                </a>
                <p className="text-xs text-muted-foreground">Stored privately. Links expire after 5 minutes.</p>
              </div>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">No file attached.{writable ? " You can attach one by editing the invoice." : ""}</p>
            )}
          </section>
        </div>

        <aside className="grid content-start gap-6">
          <section className="rounded-2xl border bg-card p-5" aria-labelledby="facts-h">
            <h2 id="facts-h" className="sr-only">
              Details
            </h2>
            <dl className="grid gap-3 text-sm">
              <div>
                <dt className="text-muted-foreground">Invoice date</dt>
                <dd className="font-medium">{shortDate(inv.invoice_date)}</dd>
              </div>
              {inv.due_on ? (
                <div>
                  <dt className="text-muted-foreground">Due</dt>
                  <dd className="font-medium">
                    {shortDate(inv.due_on)}
                    {due ? <span className={due.overdue ? "block font-semibold text-destructive" : "block text-muted-foreground"}>{due.text}</span> : null}
                  </dd>
                </div>
              ) : null}
              {inv.paid_on ? (
                <div>
                  <dt className="text-muted-foreground">Paid on</dt>
                  <dd className="font-medium">{shortDate(inv.paid_on)}</dd>
                </div>
              ) : null}
              <div>
                <dt className="text-muted-foreground">Vehicle</dt>
                <dd className="font-medium">
                  {inv.vehicles ? (
                    <Link href={`/fleet/${inv.vehicles.id}`} className="text-primary underline-offset-4 hover:underline">
                      Unit {inv.vehicles.unit_number} · {inv.vehicles.make} {inv.vehicles.model}
                    </Link>
                  ) : (
                    "Not linked"
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Repair</dt>
                <dd className="font-medium">
                  {inv.repair_requests ? (
                    can(membership.role, "repairs.manage") ? (
                      <Link href={`/repairs/${inv.repair_requests.id}`} className="text-primary underline-offset-4 hover:underline">
                        {repairNumber(inv.repair_requests.number)} · {inv.repair_requests.title}
                      </Link>
                    ) : (
                      `${repairNumber(inv.repair_requests.number)} · ${inv.repair_requests.title}`
                    )
                  ) : (
                    "Not linked"
                  )}
                </dd>
              </div>
              {inv.vendors?.phone ? (
                <div>
                  <dt className="text-muted-foreground">Shop phone</dt>
                  <dd className="font-medium">
                    <a href={`tel:${inv.vendors.phone}`} className="text-primary underline-offset-4 hover:underline">
                      {inv.vendors.phone}
                    </a>
                  </dd>
                </div>
              ) : null}
              <div>
                <dt className="text-muted-foreground">Entered by</dt>
                <dd className="font-medium">{name(inv.created_by)}</dd>
              </div>
              {inv.reviewed_at ? (
                <div>
                  <dt className="text-muted-foreground">Reviewed</dt>
                  <dd className="font-medium">
                    {name(inv.reviewed_by)}, {when(inv.reviewed_at)}
                  </dd>
                </div>
              ) : null}
              {inv.notes ? (
                <div>
                  <dt className="text-muted-foreground">Notes</dt>
                  <dd className="whitespace-pre-wrap">{inv.notes}</dd>
                </div>
              ) : null}
            </dl>
          </section>

          {writable ? (
            <section className="grid gap-4 rounded-2xl border bg-card p-5" aria-labelledby="actions-h">
              <h2 id="actions-h" className="text-lg font-bold">
                Actions
              </h2>
              <PaymentControls status={inv.status as "paid" | "unpaid"} today={today} markPaid={markPaid.bind(null, inv.id)} markUnpaid={markUnpaid.bind(null, inv.id)} />
              <Link href={`/invoices/${inv.id}/edit`} className={buttonVariants({ variant: "outline", size: "lg", className: "h-11" })}>
                <Pencil aria-hidden /> Edit details
              </Link>
              <VoidControl voidInvoice={voidInvoice.bind(null, inv.id)} />
            </section>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
