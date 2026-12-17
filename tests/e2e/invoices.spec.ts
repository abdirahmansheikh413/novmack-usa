import { devices, expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { admin, uniqueEmail } from "./support";

const PASSWORD = "Truckstop2026";
const ORG = { p_contact_name: "Dana Ruiz", p_contact_email: "dana@example.test", p_contact_phone: "", p_fleet_size: 8, p_address_line1: "100 Main St", p_address_line2: "", p_city: "Dallas", p_state: "TX", p_postal_code: "75201", p_country: "US", p_language: "en" };
// A minimal real PDF and a 1×1 JPEG, so the server's file-signature checks see genuine files.
const pdf = (tag: string) => Buffer.from(`%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\n% ${tag}\ntrailer<</Root 1 0 R>>\n%%EOF\n`);
const JPEG = Buffer.from(
  "/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=",
  "base64",
);

async function user(tag: string, name: string) {
  const email = uniqueEmail(tag);
  const { data, error } = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true, user_metadata: { full_name: name } });
  if (error) throw error;
  return { email, id: data.user.id };
}

async function fleet() {
  const owner = await user("inv-owner", "Dana Ruiz");
  const client = createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  await client.auth.signInWithPassword({ email: owner.email, password: PASSWORD });
  const { data: org, error } = await client.rpc("create_organization", { ...ORG, p_name: `Invoice Co ${Date.now().toString(36)}` });
  if (error) throw error;
  const { data: truck } = await client
    .from("vehicles")
    .insert({ organization_id: org!, created_by: owner.id, unit_number: "INV-7", make: "Kenworth", model: "T680", year: 2021, category: "semi_truck", odometer_miles: 300_000 })
    .select("id")
    .single();
  await client.from("vendors").insert({ organization_id: org!, name: "Gulf Coast Diesel (test)" });
  const accountant = await user("inv-acct", "Priya Shah");
  await admin.from("organization_memberships").insert({ organization_id: org!, user_id: accountant.id, role: "accountant" });
  await admin.from("profiles").update({ active_organization_id: org! }).eq("id", accountant.id);
  const driver = await user("inv-driver", "Luis Ortega");
  await admin.from("organization_memberships").insert({ organization_id: org!, user_id: driver.id, role: "driver" });
  await admin.from("profiles").update({ active_organization_id: org! }).eq("id", driver.id);
  const { data: d } = await client.from("drivers").insert({ organization_id: org!, full_name: "Luis Ortega", user_id: driver.id }).select("id").single();
  const { error: e2 } = await client.rpc("assign_vehicle", { p_vehicle: truck!.id, p_driver: d!.id });
  if (e2) throw e2;
  return { owner, accountant, driver, truckId: truck!.id };
}

async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
}

async function noAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
}

test("accountant files an invoice with its PDF; duplicates are caught; driver sends a receipt from a phone; expenses add up", async ({ browser }) => {
  test.setTimeout(150_000);
  const { accountant, driver, owner } = await fleet();
  const file = pdf(Date.now().toString(36));

  // ── Accountant, desktop: add an itemized invoice with the original PDF ──
  const desk = await browser.newContext();
  const a = await desk.newPage();
  await login(a, accountant.email);
  await expect(a).toHaveURL(/\/overview/);
  await a.goto("/invoices");
  await expect(a.getByRole("heading", { name: "No invoices yet" })).toBeVisible();
  await noAxeViolations(a);
  await a.getByRole("link", { name: "Add invoice" }).click();
  await expect(a.getByRole("heading", { name: "Add invoice" })).toBeVisible();
  await noAxeViolations(a);

  // Validation first: no amount.
  await a.getByRole("button", { name: "Save invoice" }).click();
  await expect(a.getByText("Enter at least one amount")).toBeVisible();

  await a.getByLabel("Invoice PDF or photo").setInputFiles({ name: "gulf-coast-4471.pdf", mimeType: "application/pdf", buffer: file });
  await a.getByLabel("From").selectOption({ label: "Gulf Coast Diesel (test)" });
  await a.getByLabel("Invoice number").fill("GC-4471");
  await a.getByLabel("Vehicle").selectOption({ label: "Unit INV-7 · Kenworth T680" });
  await a.getByLabel("Enter line by line").check();
  await a.getByLabel("Description").first().fill("Replace alternator");
  await a.getByLabel("Qty").first().fill("3");
  await a.getByLabel("Unit price ($)").first().fill("120");
  await a.getByRole("button", { name: "Add line" }).click();
  await a.getByLabel("Type").nth(1).selectOption("parts");
  await a.getByLabel("Description").nth(1).fill("Alternator (reman)");
  await a.getByLabel("Qty").nth(1).fill("1");
  await a.getByLabel("Unit price ($)").nth(1).fill("410.50");
  await a.getByLabel("Tax ($)").fill("33.87");
  await expect(a.getByText("$804.37").first()).toBeVisible(); // 360 + 410.50 + 33.87
  await a.getByRole("button", { name: "Save invoice" }).click();
  await expect(a.getByText("Invoice saved.")).toBeVisible({ timeout: 20_000 });
  await expect(a.getByRole("heading", { name: /Gulf Coast Diesel \(test\)/ })).toBeVisible();
  await expect(a.getByRole("cell", { name: "Replace alternator" })).toBeVisible();
  await expect(a.getByText("$804.37").first()).toBeVisible();
  await expect(a.getByRole("link", { name: "Open original" })).toBeVisible();
  await expect(a.getByRole("link", { name: /Unit INV-7/ })).toBeVisible();
  await noAxeViolations(a);
  const invoiceUrl = a.url().split("?")[0];

  // The original opens through a short-lived signed link.
  const fileRes = await a.request.get(`${new URL(invoiceUrl).origin}${await a.getByRole("link", { name: "Open original" }).getAttribute("href")}`, { maxRedirects: 0 });
  expect(fileRes.status()).toBe(303);
  expect(fileRes.headers().location).toContain("token=");

  // Same file again is refused before upload.
  await a.goto("/invoices/new");
  await a.getByLabel("Invoice PDF or photo").setInputFiles({ name: "copy.pdf", mimeType: "application/pdf", buffer: file });
  await a.getByLabel("Vendor name").fill("Someone Else");
  await a.getByLabel("Labor ($)").fill("10");
  await a.getByRole("button", { name: "Save invoice" }).click();
  await expect(a.getByText(/This file is already in Invoice Cloud/)).toBeVisible();
  await expect(a.getByRole("link", { name: "Open the invoice that's already filed" })).toBeVisible();

  // Same vendor + number is refused; same vendor + date + total only warns.
  await a.goto("/invoices/new");
  await a.getByLabel("From").selectOption({ label: "Gulf Coast Diesel (test)" });
  await a.getByLabel("Invoice number").fill("gc-4471");
  await a.getByLabel("Labor ($)").fill("10");
  await a.getByRole("button", { name: "Save invoice" }).click();
  await expect(a.getByText(/Invoice #GC-4471 from Gulf Coast Diesel \(test\) is already filed/)).toBeVisible();
  await a.getByLabel("Invoice number").fill("");
  await a.getByLabel("Labor ($)").fill("770.50");
  await a.getByLabel("Tax ($)").fill("33.87");
  await a.getByRole("button", { name: "Save invoice" }).click();
  await expect(a.getByText(/Possible duplicate/)).toBeVisible();
  await a.getByRole("button", { name: "Let me check" }).click();

  // Mark the first invoice paid.
  await a.goto(invoiceUrl);
  await a.getByRole("button", { name: "Mark as paid" }).click();
  await expect(a.getByText("Marked as paid")).toBeVisible();
  await expect(a.locator("main").getByText("Paid", { exact: true }).first()).toBeVisible();

  // ── Driver, phone: send a fuel receipt ──
  const phone = await browser.newContext({ ...devices["iPhone 13"] });
  const d = await phone.newPage();
  await login(d, driver.email);
  await expect(d).toHaveURL(/\/driver$/);
  await d.getByRole("link", { name: "Send a receipt" }).click();
  await expect(d.getByRole("heading", { name: "Send a receipt" })).toBeVisible();
  await d.getByRole("button", { name: "Send receipt" }).click();
  await expect(d.getByText("Add a photo of the receipt")).toBeVisible();
  await d.locator('input[type="file"]').setInputFiles({ name: "fuel.jpg", mimeType: "image/jpeg", buffer: JPEG });
  await expect(d.getByRole("img", { name: "Receipt photo preview" })).toBeVisible();
  await d.getByLabel("Where was it bought?").fill("Fuel Stop 9 (test)");
  await d.getByLabel("Total ($)").fill("418.30");
  await noAxeViolations(d);
  await d.getByRole("button", { name: "Send receipt" }).click();
  await expect(d.getByText("Receipt sent. The office will check it.")).toBeVisible({ timeout: 20_000 });
  await expect(d.getByText("Fuel Stop 9 (test)")).toBeVisible();
  await expect(d.getByText("Waiting for office")).toBeVisible();
  expect(await d.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  // Drivers can't open Invoice Cloud.
  await d.goto("/invoices");
  await expect(d).toHaveURL(/\/no-access/);

  // ── Accountant reviews the receipt ──
  await a.goto("/invoices?review=1");
  await a.getByRole("link", { name: /Fuel Stop 9 \(test\)/ }).click();
  await expect(a.getByText("Driver receipt waiting for review.")).toBeVisible();
  await expect(a.getByRole("img", { name: /Original: fuel.jpg/ })).toBeVisible();
  await a.getByRole("button", { name: "Mark as reviewed" }).click();
  await expect(a.getByText("Receipt reviewed")).toBeVisible();

  // ── Owner: expenses and dashboard reflect both ──
  const o = await (await browser.newContext()).newPage();
  await login(o, owner.email);
  await expect(o.getByRole("heading", { name: "Spending" })).toBeVisible();
  await expect(o.getByRole("region", { name: "Spending" }).getByRole("link", { name: "$1,222.67" }).first()).toBeVisible(); // 804.37 + 418.30
  await o.goto("/expenses");
  await expect(o.getByText("$1,222.67").first()).toBeVisible();
  await expect(o.getByRole("link", { name: /Unit INV-7/ })).toBeVisible();
  await o.getByText("Show as a table").click();
  await expect(o.getByRole("table", { name: "Spending by month and category" })).toBeVisible();
  await noAxeViolations(o);
  const csv = await o.request.get("/api/expenses/export?range=12m");
  expect(csv.headers()["content-type"]).toContain("text/csv");
  const text = await csv.text();
  expect(text).toContain("INV-7");
  expect(text).toContain("804.37");
  const list = await o.request.get("/api/invoices/export");
  expect(await list.text()).toContain("GC-4471");

  // Dark mode accessibility on the chart page.
  await o.emulateMedia({ colorScheme: "dark" });
  await o.reload();
  await noAxeViolations(o);

  // A driver can't download the CSV either.
  expect((await d.request.get("/api/invoices/export")).status()).toBe(404);
});
