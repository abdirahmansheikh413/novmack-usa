import type { Metadata } from "next";
import Link from "next/link";
import { Download, FileText, Paperclip, Plus, Receipt } from "lucide-react";
import { requireCapability } from "@/lib/auth/guards";
import { can } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { invoiceQuery } from "@/lib/services/invoices";
import { filtersToQuery, hasFilters, parseInvoiceFilters } from "@/lib/invoice-filters";
import { CATEGORY_LABELS, EXPENSE_CATEGORIES, dueLabel, shortDate } from "@/lib/invoices";
import { todayISO } from "@/lib/maintenance";
import { formatCents } from "@/lib/money";
import { repairNumber } from "@/lib/repairs";
import { InvoiceStatusBadge } from "@/components/invoices/invoice-status-badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Invoice Cloud" };

const PAGE = 200;
const control = "h-11 w-full rounded-lg border border-input bg-background px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30";

export default async function InvoicesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { membership } = await requireCapability("invoices.read");
  const org = membership.organizationId;
  const f = parseInvoiceFilters(await searchParams);
  const supabase = await createClient();
  const [{ data: invoices, count, error }, { data: vehicles }, { count: reviewCount }, { data: openRows }] = await Promise.all([
    invoiceQuery(supabase, org, f, PAGE),
    supabase.from("vehicles").select("id, unit_number").eq("organization_id", org).order("unit_number"),
    supabase.from("invoices").select("id", { count: "exact", head: true }).eq("organization_id", org).eq("needs_review", true).neq("status", "void"),
    supabase.from("invoices").select("total_cents").eq("organization_id", org).eq("status", "unpaid"),
  ]);
  if (error) throw new Error("Couldn't load invoices");
  const today = todayISO();
  const outstanding = (openRows ?? []).reduce((s, r) => s + (r.total_cents ?? 0), 0);
  const shownTotal = invoices.filter((i) => i.status !== "void").reduce((s, i) => s + (i.total_cents ?? 0), 0);
  const query = filtersToQuery(f);

  return (
    <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold">Invoice Cloud</h1>
          <p className="mt-1 text-muted-foreground">Every invoice and receipt, with the original file, linked to the truck and repair it was for.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`/api/invoices/export${query}`} className={buttonVariants({ size: "lg", variant: "outline", className: "h-11" })}>
            <Download aria-hidden /> Export CSV
          </a>
          {can(membership.role, "invoices.write") ? (
            <Link href="/invoices/new" className={buttonVariants({ size: "lg", className: "h-11" })}>
              <Plus aria-hidden /> Add invoice
            </Link>
          ) : null}
        </div>
      </div>

      <dl className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border bg-card p-4">
          <dt className="text-sm text-muted-foreground">Outstanding (unpaid)</dt>
          <dd className="text-2xl font-extrabold tabular-nums">{formatCents(outstanding)}</dd>
          <dd className="text-sm">
            <Link href="/invoices?status=unpaid" className="text-primary underline-offset-4 hover:underline">
              {(openRows ?? []).length} unpaid
            </Link>
          </dd>
        </div>
        <div className="rounded-2xl border bg-card p-4">
          <dt className="text-sm text-muted-foreground">Driver receipts to review</dt>
          <dd className="text-2xl font-extrabold tabular-nums">{reviewCount ?? 0}</dd>
          <dd className="text-sm">
            <Link href="/invoices?review=1" className="text-primary underline-offset-4 hover:underline">
              Review receipts
            </Link>
          </dd>
        </div>
        <div className="rounded-2xl border bg-card p-4">
          <dt className="text-sm text-muted-foreground">{hasFilters(f) ? "Total of this view" : "Total shown"} (excluding void)</dt>
          <dd className="text-2xl font-extrabold tabular-nums">{formatCents(shownTotal)}</dd>
          <dd className="text-sm text-muted-foreground">
            {count ?? 0} {count === 1 ? "invoice" : "invoices"}
            {(count ?? 0) > PAGE ? `, newest ${PAGE} shown` : ""}
          </dd>
        </div>
      </dl>

      <form method="get" className="grid gap-3 rounded-2xl border bg-card p-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))]" aria-label="Filter invoices">
        <div className="grid gap-1.5">
          <label htmlFor="iq" className="text-sm font-medium">
            Search
          </label>
          <input id="iq" name="q" type="search" defaultValue={f.q} placeholder="Vendor, invoice number or note" className={control} />
        </div>
        <div className="grid gap-1.5">
          <label htmlFor="is" className="text-sm font-medium">
            Status
          </label>
          <select id="is" name="status" defaultValue={f.status ?? ""} className={control}>
            <option value="">Any</option>
            <option value="unpaid">Unpaid</option>
            <option value="paid">Paid</option>
            <option value="void">Void</option>
          </select>
        </div>
        <div className="grid gap-1.5">
          <label htmlFor="ic" className="text-sm font-medium">
            Category
          </label>
          <select id="ic" name="category" defaultValue={f.category ?? ""} className={control}>
            <option value="">Any</option>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABELS[c]}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-1.5">
          <label htmlFor="iv" className="text-sm font-medium">
            Vehicle
          </label>
          <select id="iv" name="vehicle" defaultValue={f.vehicle ?? ""} className={control}>
            <option value="">Any</option>
            {(vehicles ?? []).map((v) => (
              <option key={v.id} value={v.id}>
                Unit {v.unit_number}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-1.5">
          <label htmlFor="if" className="text-sm font-medium">
            From
          </label>
          <input id="if" name="from" type="date" defaultValue={f.from} className={control} />
        </div>
        <div className="grid gap-1.5">
          <label htmlFor="it" className="text-sm font-medium">
            To
          </label>
          <input id="it" name="to" type="date" defaultValue={f.to} className={control} />
        </div>
        <label className="flex min-h-11 items-center gap-3 self-end text-sm">
          <input type="checkbox" name="review" value="1" defaultChecked={f.review} className="size-5 accent-[var(--primary)]" />
          Needs review only
        </label>
        <div className="flex gap-2 self-end">
          <button type="submit" className={buttonVariants({ size: "lg", className: "h-11 flex-1" })}>
            Apply
          </button>
          {hasFilters(f) ? (
            <Link href="/invoices" className={buttonVariants({ size: "lg", variant: "ghost", className: "h-11" })}>
              Clear
            </Link>
          ) : null}
        </div>
      </form>

      {invoices.length === 0 ? (
        <div className="grid place-items-center rounded-2xl border border-dashed bg-card px-6 py-16 text-center">
          <div className="grid size-14 place-items-center rounded-2xl bg-primary/12 text-primary">
            <Receipt className="size-7" aria-hidden />
          </div>
          <h2 className="mt-5 text-xl font-bold">{hasFilters(f) ? "No invoices match these filters" : "No invoices yet"}</h2>
          <p className="mt-2 max-w-md text-muted-foreground">
            {hasFilters(f) ? "Try a wider date range or clear the filters." : "Upload a repair shop invoice or a receipt to start tracking what each truck costs."}
          </p>
        </div>
      ) : (
        <ul className="grid gap-3">
          {invoices.map((i) => {
            const due = dueLabel(i.status, i.due_on, today);
            return (
              <li key={i.id}>
                <Link href={`/invoices/${i.id}`} className={cn("grid gap-2 rounded-2xl border bg-card p-4 hover:border-primary/50 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:px-6", i.status === "void" && "opacity-70")}>
                  <div className="min-w-0">
                    <p className="text-sm text-muted-foreground">
                      {shortDate(i.invoice_date)} · {CATEGORY_LABELS[i.category]}
                      {i.vehicles?.unit_number ? ` · Unit ${i.vehicles.unit_number}` : ""}
                      {i.repair_requests ? ` · ${repairNumber(i.repair_requests.number)}` : ""}
                    </p>
                    <p className="flex items-center gap-2 truncate text-lg font-bold">
                      {i.kind === "receipt" ? <Receipt className="size-4 shrink-0 text-muted-foreground" aria-label="Receipt" /> : <FileText className="size-4 shrink-0 text-muted-foreground" aria-label="Invoice" />}
                      <span className="truncate">
                        {i.vendor_name}
                        {i.invoice_number ? <span className="font-normal text-muted-foreground"> #{i.invoice_number}</span> : null}
                      </span>
                      {i.document_id ? <Paperclip className="size-4 shrink-0 text-muted-foreground" aria-label="Original file attached" /> : null}
                    </p>
                    {i.needs_review || due ? (
                      <p className="text-sm">
                        {i.needs_review ? <span className="font-semibold text-primary">Driver receipt · needs review</span> : null}
                        {i.needs_review && due ? " · " : null}
                        {due ? <span className={due.overdue ? "font-semibold text-destructive" : "text-muted-foreground"}>{due.text}</span> : null}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex items-center justify-between gap-3 sm:justify-end">
                    <span className="text-xl font-extrabold tabular-nums">{formatCents(i.total_cents)}</span>
                    <InvoiceStatusBadge status={i.status} />
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
