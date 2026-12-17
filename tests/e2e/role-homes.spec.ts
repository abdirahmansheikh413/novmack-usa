import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { admin, uniqueEmail } from "./support";

// Read-only checks use the demo company (needs DEMO_MODE=on, the local default). The approval
// test makes its own company, so it can change data without disturbing the demo.

async function a11y(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
}

async function tryAs(page: Page, button: string) {
  await page.goto("/try");
  await page.getByRole("button", { name: button }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/try"));
}

const sidebar = (page: Page) => page.getByRole("navigation").first().getByRole("link");

test("each office role gets a home page built around its own job", async ({ page }) => {
  // ── Owner ──
  await tryAs(page, "Try as fleet owner");
  await expect(page).toHaveURL(/\/overview$/);
  await expect(page.getByText("How the business is doing, and the decisions waiting on you.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Waiting for your approval" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Approve repair R-\d+, Unit 102$/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Spending" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Most expensive vehicles" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Recent activity" })).toBeVisible();
  await expect(page.getByText("Fleet availability")).toBeVisible();
  // The demo company has a fleet manager, so the owner's page leaves the day-to-day lists to them.
  await expect(page.getByRole("heading", { name: "New reports to review" })).toHaveCount(0);
  await expect(sidebar(page).nth(1)).toHaveText(/Repairs/);
  await a11y(page);

  // ── Manager ──
  await tryAs(page, "Try as fleet manager");
  await expect(page.getByText("What needs doing today across the fleet.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "New reports to review" })).toBeVisible();
  await expect(page.getByRole("region", { name: "New reports to review" }).getByText("Air leak at rear brake chamber")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Open repairs" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Open repairs" }).getByText("Example Diesel Repair (demo)").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Maintenance due" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Trucks not working" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Spending" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "New repair" })).toBeVisible();
  await expect(sidebar(page).nth(2)).toHaveText(/Maintenance/);
  await a11y(page);

  // ── Accountant ──
  await tryAs(page, "Try as accountant");
  await expect(page).toHaveURL(/\/overview$/);
  await expect(page.getByText("Money to handle: receipts to review and invoices to pay.")).toBeVisible();
  const review = page.getByRole("region", { name: "Receipts to review" });
  await expect(review.getByText("Demo Truck Wash")).toBeVisible();
  await expect(review.getByText("Sample Fuel Stop #12 (demo)")).toHaveCount(0); // already reviewed
  await expect(page.getByRole("heading", { name: "Invoices to pay" })).toBeVisible();
  await expect(page.getByRole("table", { name: /Spending this month so far/ })).toBeVisible();
  await expect(page.getByRole("link", { name: "Add invoice" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Export unpaid (CSV)" })).toHaveAttribute("href", "/api/invoices/export?status=unpaid");
  // Not the accountant's job, so not on their page.
  for (const h of ["Fleet by status", "Maintenance due", "Waiting for your approval", "Open repairs"]) await expect(page.getByRole("heading", { name: h })).toHaveCount(0);
  await expect(sidebar(page).nth(1)).toHaveText(/Invoice Cloud/);
  await a11y(page);
});

test("the owner approves a repair from the home page", async ({ page }) => {
  const PASSWORD = "Truckstop2026";
  const email = uniqueEmail("home-owner");
  const { data: u, error } = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true, user_metadata: { full_name: "Rosa Diaz" } });
  if (error) throw error;
  const client = createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  await client.auth.signInWithPassword({ email, password: PASSWORD });
  const { data: org } = await client
    .rpc("create_organization", { p_name: `Home Co ${Date.now().toString(36)}`, p_contact_name: "Rosa Diaz", p_contact_email: "rosa@example.test", p_contact_phone: "", p_fleet_size: 3, p_address_line1: "1 Main St", p_address_line2: "", p_city: "Austin", p_state: "TX", p_postal_code: "73301", p_country: "US", p_language: "en" })
    .throwOnError();
  const { data: truck } = await client.from("vehicles").insert({ organization_id: org!, created_by: u.user.id, unit_number: "H-1", make: "Volvo", model: "VNL", year: 2022, category: "semi_truck" }).select("id").single().throwOnError();
  const { data: repairId } = await client.rpc("report_repair", { p_vehicle: truck!.id, p_title: "Brake chamber leak", p_description: "Hissing at the rear axle", p_priority: "high" }).throwOnError();
  const repair = { id: repairId as unknown as string };
  await client.from("repair_requests").update({ status: "under_review" }).eq("id", repair.id).throwOnError();
  await client.from("repair_requests").update({ status: "awaiting_approval", estimated_cost_cents: 84_000 }).eq("id", repair.id).throwOnError();

  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL(/\/overview$/);
  const queue = page.getByRole("region", { name: "Waiting for your approval" });
  await expect(queue.getByText("Unit H-1 · Brake chamber leak")).toBeVisible();
  // No fleet manager in this company, so the owner also sees the day-to-day lists.
  await expect(page.getByRole("heading", { name: "New reports to review" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Maintenance due" })).toBeVisible();
  await expect(queue.getByText(/Estimate \$840\.00/)).toBeVisible();
  await queue.getByRole("button", { name: /^Approve repair/ }).click();
  await expect(page.getByText("Repair approved.")).toBeVisible();
  await expect(queue.getByText("Nothing is waiting for approval.")).toBeVisible();

  const { data: after } = await admin.from("repair_requests").select("status").eq("id", repair.id).single();
  expect(after?.status).toBe("approved");
  const { data: decision } = await admin.from("repair_approvals").select("decision, approved_amount_cents").eq("repair_request_id", repair.id).single();
  expect(decision).toEqual({ decision: "approved", approved_amount_cents: 84_000 });
});
