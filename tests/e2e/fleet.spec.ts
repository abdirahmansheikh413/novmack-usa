import { devices, expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { admin, confirmLinkFor, uniqueEmail } from "./support";

const PASSWORD = "Truckstop2026";
const ORG = { p_contact_name: "Dana Ruiz", p_contact_email: "dana@example.test", p_contact_phone: "", p_fleet_size: 8, p_address_line1: "100 Main St", p_address_line2: "", p_city: "Dallas", p_state: "TX", p_postal_code: "75201", p_country: "US", p_language: "en" };

async function ownerWithOrg(name: string) {
  const email = uniqueEmail("fleet-owner");
  const { error } = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true, user_metadata: { full_name: "Dana Ruiz" } });
  if (error) throw error;
  const client = createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  await client.auth.signInWithPassword({ email, password: PASSWORD });
  const { error: e2 } = await client.rpc("create_organization", { ...ORG, p_name: name });
  if (e2) throw e2;
  return email;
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

test("owner builds a fleet, invites a driver, and the driver logs mileage from a phone", async ({ page, browser }) => {
  test.setTimeout(120_000);
  const company = `Lone Star Haul ${Date.now().toString(36)}`;
  const ownerEmail = await ownerWithOrg(company);
  const driverEmail = uniqueEmail("fleet-driver");

  // ── Owner adds a truck ──
  await login(page, ownerEmail);
  await expect(page).toHaveURL(/\/overview/);
  await page.getByRole("link", { name: "Fleet" }).first().click();
  await expect(page.getByRole("heading", { name: "No vehicles yet" })).toBeVisible();
  await noAxeViolations(page);
  await page.getByRole("link", { name: "Add vehicle" }).first().click();
  await page.getByRole("button", { name: "Save vehicle" }).click();
  await expect(page.getByText("Enter a unit number")).toBeVisible();
  await page.getByLabel("Unit number").fill("101");
  await page.getByLabel("Category").selectOption("semi_truck");
  await page.getByLabel("VIN (optional)").fill("1fujgldr0clbp8834");
  await page.getByLabel("Make").fill("Freightliner");
  await page.getByLabel("Model").fill("Cascadia");
  await page.getByLabel("Year").fill("2022");
  await page.getByLabel("Odometer (miles)").fill("120000");
  await page.getByLabel("License plate (optional)").fill("tx 4821");
  await page.getByLabel("Plate state").selectOption("TX");
  await page.getByRole("button", { name: "Save vehicle" }).click();
  await expect(page.getByRole("heading", { name: "Unit 101" })).toBeVisible();
  await expect(page.getByText("1FUJGLDR0CLBP8834")).toBeVisible();
  await noAxeViolations(page);

  // ── Documents: a real PDF is accepted, a disguised HTML file is refused ──
  await page.getByRole("link", { name: "Documents" }).last().click();
  await page.getByLabel("File").setInputFiles({ name: "evil.pdf", mimeType: "application/pdf", buffer: Buffer.from("<html><script>alert(1)</script></html>") });
  await page.getByRole("button", { name: "Upload" }).click();
  await expect(page.getByText(/The file's contents don't match its type/)).toBeVisible();
  await page.getByLabel("File").setInputFiles({ name: "registration.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF") });
  await page.getByLabel("Type").selectOption("registration");
  await page.getByLabel("Visible to the driver assigned to this vehicle").check();
  await page.getByRole("button", { name: "Upload" }).click();
  await expect(page.getByRole("link", { name: "registration.pdf" })).toBeVisible();
  // Opening it goes through a short-lived signed URL.
  const fileRes = await page.request.get(await page.getByRole("link", { name: "registration.pdf" }).getAttribute("href") as string, { maxRedirects: 0 });
  expect(fileRes.status()).toBe(303);
  expect(fileRes.headers()["location"]).toContain("token=");
  const { count: stored } = await admin.from("documents").select("id", { count: "exact", head: true }).like("path", "%/vehicles/%").eq("file_name", "evil.pdf");
  expect(stored).toBe(0);

  // ── Mileage ──
  await page.getByRole("link", { name: "Mileage" }).click();
  await page.getByLabel("Odometer reading").fill("120500");
  await page.getByRole("button", { name: "Record mileage" }).click();
  await expect(page.getByText("Mileage recorded.")).toBeVisible();
  await page.getByLabel("Odometer reading").fill("100");
  await page.getByRole("button", { name: "Record mileage" }).click();
  await expect(page.getByText(/can't go below the current reading/)).toBeVisible();
  const vehicleUrl = page.url().split("?")[0];

  // ── Add a driver and invite them ──
  await page.goto("/drivers/new");
  await page.getByLabel("Full name").fill("Marco Diaz");
  await page.getByLabel("Email (needed to invite them)").fill(driverEmail);
  await page.getByRole("button", { name: "Save driver" }).click();
  await expect(page.getByRole("heading", { name: "Marco Diaz" })).toBeVisible();
  await page.getByRole("button", { name: "Invite to the driver app" }).click();
  const link = await page.getByLabel("Invitation link").inputValue();
  expect(link).toMatch(/\/invite\/[A-Za-z0-9_-]{43}$/);
  await noAxeViolations(page);

  // ── Assign the truck ──
  await page.goto(`${vehicleUrl}?tab=drivers`);
  await page.getByLabel("Assigned driver").selectOption({ label: "Marco Diaz" });
  await page.getByRole("button", { name: "Save assignment" }).click();
  await expect(page.getByText("Driver assigned.")).toBeVisible();
  await expect(page.getByRole("list").getByText("Marco Diaz")).toBeVisible();

  // ── Driver joins on a phone ──
  const phone = await browser.newContext({ ...devices["Pixel 7"] });
  const d = await phone.newPage();
  await d.goto(new URL(link).pathname);
  await expect(d.getByRole("heading", { name: `Join ${company}` })).toBeVisible();
  await expect(d.getByText("as Driver")).toBeVisible();
  await d.getByRole("link", { name: "Create account" }).click();
  await d.getByLabel("Full name").fill("Marco Diaz");
  await d.getByLabel("Work email").fill(driverEmail);
  await d.getByLabel("Password").fill(PASSWORD);
  await d.getByRole("button", { name: "Create account" }).click();
  await expect(d).toHaveURL(/verify-email/);
  await d.goto(await confirmLinkFor(driverEmail));
  await expect(d.getByRole("heading", { name: "You've been invited" })).toBeVisible();
  await d.getByRole("button", { name: `Join ${company}` }).click();
  await expect(d).toHaveURL(/\/driver$/);
  await expect(d.getByRole("heading", { name: "Unit 101" })).toBeVisible();
  await expect(d.getByText("120,500 mi")).toBeVisible();
  await expect(d.getByRole("link", { name: /registration\.pdf/ })).toBeVisible();
  await noAxeViolations(d);
  await d.getByLabel("Odometer reading").fill("120812");
  await d.getByRole("button", { name: "Record mileage" }).click();
  await expect(d.getByText("Mileage recorded.")).toBeVisible();
  await expect(d.getByText("120,812 mi")).toBeVisible();
  // Drivers can't open management pages.
  await d.goto("/drivers");
  await expect(d).toHaveURL(/\/no-access$/);
  await expect(d.getByRole("heading", { name: "You don't have access to that page" })).toBeVisible();
  await phone.close();

  // ── Owner sees it on the dashboard ──
  await page.goto("/overview");
  await expect(page.getByText("Logged 120,812 mi on Unit 101")).toBeVisible();
  await noAxeViolations(page);
  await page.goto("/settings/team");
  await expect(page.getByText(driverEmail).first()).toBeVisible();
  await noAxeViolations(page);
  await page.goto("/settings");
  await expect(page.getByLabel("Company name")).toHaveValue(company);
  await noAxeViolations(page);
});

test("fleet search and filters", async ({ page }) => {
  const email = await ownerWithOrg(`Search Co ${Date.now().toString(36)}`);
  await login(page, email);
  await expect(page).toHaveURL(/\/overview/);
  const { data: m } = await admin.from("profiles").select("id, active_organization_id").eq("email", email).single();
  const rows = [
    { unit_number: "T-1", make: "Kenworth", model: "T680", category: "semi_truck" as const, status: "active" as const },
    { unit_number: "V-7", make: "Ford", model: "Transit", category: "commercial_van" as const, status: "out_of_service" as const },
  ];
  for (const r of rows) await admin.from("vehicles").insert({ ...r, organization_id: m!.active_organization_id!, created_by: m!.id, year: 2020 });
  await page.goto("/fleet?q=transit");
  await expect(page.getByRole("cell", { name: "V-7" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "T-1" })).toHaveCount(0);
  await page.goto("/fleet?status=out_of_service");
  await expect(page.getByText("1 vehicle match your filters")).toBeVisible();
  await page.goto("/fleet?q=%27);drop");
  await expect(page.getByRole("heading", { name: "Fleet" })).toBeVisible();
});

test("fleet pages meet contrast rules in dark mode with every vehicle status", async ({ browser }) => {
  const email = await ownerWithOrg(`Dark Co ${Date.now().toString(36)}`);
  const { data: m } = await admin.from("profiles").select("id, active_organization_id").eq("email", email).single();
  const statuses = ["active", "under_repair", "maintenance_due", "out_of_service"] as const;
  for (const [i, status] of statuses.entries())
    await admin.from("vehicles").insert({ unit_number: `D-${i}`, make: "Mack", model: "Anthem", year: 2021, category: "semi_truck", status, organization_id: m!.active_organization_id!, created_by: m!.id });
  for (const colorScheme of ["light", "dark"] as const) {
    const ctx = await browser.newContext({ colorScheme });
    const page = await ctx.newPage();
    await login(page, email);
    await expect(page).toHaveURL(/\/overview/);
    await noAxeViolations(page);
    await page.goto("/fleet");
    await expect(page.getByRole("cell", { name: "D-3" })).toBeVisible();
    await noAxeViolations(page);
    await ctx.close();
  }
});
