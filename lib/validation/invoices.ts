import { z } from "zod";
import { optionalText } from "./common";
import { dollars } from "./repairs";
import { parseDollarsToCents } from "@/lib/money";
import { EXPENSE_CATEGORIES, RECEIPT_CATEGORIES, sumLines } from "@/lib/invoices";

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a date").refine((d) => !Number.isNaN(Date.parse(d)), "Enter a valid date");
const optionalDate = z.union([isoDate, z.literal("")]).optional().transform((v) => (v ? v : undefined));
const optionalId = z.union([z.uuid(), z.literal("")]).optional().transform((v) => (v ? v : null));
/** Tomorrow in UTC: allows for time zones, same rule as the database. */
const notFuture = (d: string) => d <= new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);

const lineItem = z.object({
  kind: z.enum(["labor", "parts", "other"]),
  description: z.string().trim().min(1, "Describe the line").max(200),
  quantity: z.coerce.number({ error: "Enter a quantity" }).positive("Quantity must be more than 0").max(100000).multipleOf(0.01, "Up to 2 decimals"),
  unitPrice: z.string().transform((v, ctx) => {
    const c = parseDollarsToCents(v);
    if (c === null || Number.isNaN(c)) {
      ctx.addIssue({ code: "custom", message: "Enter a price like 95 or 95.50" });
      return z.NEVER;
    }
    return c;
  }),
});
export type LineItemInput = z.input<typeof lineItem>;

/** Line items arrive as a JSON string in one hidden field. */
const lineItems = z
  .string()
  .optional()
  .transform((v, ctx) => {
    if (!v) return [];
    try {
      const parsed = z.array(lineItem).max(100, "100 lines at most").safeParse(JSON.parse(v));
      if (parsed.success) return parsed.data.map((l) => ({ kind: l.kind, description: l.description, quantity: l.quantity, unitPriceCents: l.unitPrice }));
      const issue = parsed.error.issues[0];
      ctx.addIssue({ code: "custom", message: issue ? `Line ${Number(issue.path[0]) + 1}: ${issue.message}` : "Check the line items" });
    } catch {
      ctx.addIssue({ code: "custom", message: "Check the line items" });
    }
    return z.NEVER;
  });

export const invoiceSchema = z
  .object({
    category: z.enum(EXPENSE_CATEGORIES, { error: "Choose a category" }),
    vendorId: z.union([z.uuid(), z.literal(""), z.literal("other")]).optional().transform((v) => (v && v !== "other" ? v : null)),
    vendorName: optionalText(120),
    invoiceNumber: optionalText(60),
    invoiceDate: isoDate.refine(notFuture, "The invoice date can't be in the future").refine((d) => d >= "2000-01-01", "Check the year"),
    dueOn: optionalDate,
    vehicleId: optionalId,
    repairId: optionalId,
    labor: dollars,
    parts: dollars,
    other: dollars,
    tax: dollars,
    status: z.enum(["unpaid", "paid"]).default("unpaid"),
    paidOn: optionalDate,
    notes: optionalText(2000),
    items: lineItems,
    confirmDuplicate: z.string().optional().transform((v) => v === "1"),
  })
  .superRefine((v, ctx) => {
    if (!v.vendorId && (!v.vendorName || v.vendorName.length < 2)) ctx.addIssue({ code: "custom", path: ["vendorName"], message: "Enter who the invoice is from" });
    if (v.dueOn && v.dueOn < v.invoiceDate) ctx.addIssue({ code: "custom", path: ["dueOn"], message: "The due date can't be before the invoice date" });
    if (v.paidOn && v.status === "paid" && v.paidOn < v.invoiceDate) ctx.addIssue({ code: "custom", path: ["paidOn"], message: "The paid date can't be before the invoice date" });
    if (v.paidOn && !notFuture(v.paidOn)) ctx.addIssue({ code: "custom", path: ["paidOn"], message: "The paid date can't be in the future" });
    const sums = v.items.length ? sumLines(v.items) : { labor: v.labor ?? 0, parts: v.parts ?? 0, other: v.other ?? 0 };
    if (sums.labor + sums.parts + sums.other + (v.tax ?? 0) <= 0) ctx.addIssue({ code: "custom", path: [v.items.length ? "items" : "labor"], message: "Enter at least one amount" });
    if (sums.labor + sums.parts + sums.other + (v.tax ?? 0) > 100_000_000) ctx.addIssue({ code: "custom", path: ["tax"], message: "That total is too large" });
  });
export type InvoiceInput = z.output<typeof invoiceSchema>;

export const invoiceFileSchema = z.object({
  fileName: z.string().trim().min(1).max(200),
  mimeType: z.enum(["application/pdf", "image/jpeg", "image/png", "image/webp"], { error: "Upload a PDF, JPEG, PNG or WebP file" }),
  size: z.number().int().min(1, "That file is empty").max(15 * 1024 * 1024, "Files must be 15 MB or smaller"),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
});
export type InvoiceFile = z.input<typeof invoiceFileSchema>;

export const receiptSchema = z.object({
  vehicleId: z.uuid({ error: "Choose a vehicle" }),
  merchant: z.string().trim().min(2, "Where was it bought?").max(120),
  date: isoDate.refine(notFuture, "The date can't be in the future"),
  amount: z.string().transform((v, ctx) => {
    const c = parseDollarsToCents(v);
    if (c === null || Number.isNaN(c) || c < 1) {
      ctx.addIssue({ code: "custom", message: "Enter the total, like 84.20" });
      return z.NEVER;
    }
    if (c > 10_000_000) {
      ctx.addIssue({ code: "custom", message: "That's more than a receipt can be. Ask the office to enter it as an invoice." });
      return z.NEVER;
    }
    return c;
  }),
  category: z.enum(RECEIPT_CATEGORIES, { error: "Choose what it was for" }),
  note: optionalText(500),
});

export const voidSchema = z.object({ reason: z.string().trim().min(3, "Say why it's being voided").max(500) });
export const paidSchema = z.object({ paidOn: isoDate.refine(notFuture, "The paid date can't be in the future") });
