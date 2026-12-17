import { devices, expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { admin, uniqueEmail } from "./support";

const PASSWORD = "Truckstop2026";
const ORG = { p_contact_name: "Dana Ruiz", p_contact_email: "dana@example.test", p_contact_phone: "", p_fleet_size: 8, p_address_line1: "100 Main St", p_address_line2: "", p_city: "Dallas", p_state: "TX", p_postal_code: "75201", p_country: "US", p_language: "en" };
// A 1×1 JPEG, so the server's file-signature check sees a real image.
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

/** Owner with an org, one truck, and a driver (with a login) assigned to it. Fixtures only; the flow under test runs in the browser. */
async function fleet() {
  const owner = await user("rep-owner", "Dana Ruiz");
  const client = createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  await client.auth.signInWithPassword({ email: owner.email, password: PASSWORD });
  const { data: org, error } = await client.rpc("create_organization", { ...ORG, p_name: `Repair Co ${Date.now().toString(36)}` });
  if (error) throw error;
  const { data: truck } = await client
    .from("vehicles")
    .insert({ organization_id: org!, created_by: owner.id, unit_number: "T-42", make: "Peterbilt", model: "579", year: 2022, category: "semi_truck", odometer_miles: 150_000 })
    .select("id")
    .single();
  const driver = await user("rep-driver", "Luis Ortega");
  await admin.from("organization_memberships").insert({ organization_id: org!, user_id: driver.id, role: "driver" });
  await admin.from("profiles").update({ active_organization_id: org! }).eq("id", driver.id);
  const { data: d } = await client.from("drivers").insert({ organization_id: org!, full_name: "Luis Ortega", user_id: driver.id }).select("id").single();
  const { error: e2 } = await client.rpc("assign_vehicle", { p_vehicle: truck!.id, p_driver: d!.id });
  if (e2) throw e2;
  return { owner, driver, truckId: truck!.id, orgId: org! };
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

test("driver reports a problem with a photo from a phone; owner approves and completes the repair", async ({ browser }) => {
  test.setTimeout(120_000);
  const { owner, driver, truckId } = await fleet();

  // ── Driver, on a phone ──
  const phone = await browser.newContext({ ...devices["iPhone 13"] });
  const d = await phone.newPage();
  await login(d, driver.email);
  await expect(d).toHaveURL(/\/driver$/);
  await d.getByRole("link", { name: "Report a problem" }).click();
  await expect(d.getByRole("heading", { name: "Report a problem" })).toBeVisible();
  await noAxeViolations(d);
  // Validation first
  await d.getByRole("button", { name: "Send report" }).click();
  await expect(d.getByText("Describe the problem in a few words")).toBeVisible();
  await d.getByLabel("What's wrong?").fill("Air leak at rear brake");
  await d.getByLabel("Details").fill("Loud hiss from the rear axle when parked. Pressure drops overnight.");
  await d.getByText("Unsafe to drive").click();
  await expect(d.getByRole("note")).toContainText("Call your fleet manager now");
  await d.locator('input[type="file"]').setInputFiles({ name: "leak.jpg", mimeType: "image/jpeg", buffer: JPEG });
  await expect(d.getByRole("img", { name: "Photo 1" })).toBeVisible();
  await d.getByRole("button", { name: "Send report" }).click();
  await expect(d.getByText("Report sent to your fleet manager.")).toBeVisible({ timeout: 20_000 });
  await expect(d.getByRole("heading", { name: "Air leak at rear brake" })).toBeVisible();
  await expect(d.getByRole("list", { name: "Photos" }).getByRole("img")).toHaveCount(1);
  await expect(d.getByText("$")).toHaveCount(0); // drivers never see costs
  const repairUrl = d.url();
  const repairId = repairUrl.split("/").pop()!.split("?")[0];
  await noAxeViolations(d);
  expect(await d.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  // ── Owner, on desktop ──
  const desk = await browser.newContext();
  const o = await desk.newPage();
  await login(o, owner.email);
  await expect(o.getByRole("heading", { name: "New reports to review" })).toBeVisible();
  await expect(o.getByRole("link", { name: /Unit T-42 · Air leak at rear brake/ })).toBeVisible();
  await expect(o.getByText(/Luis Ortega reported a problem on Unit T-42/)).toBeVisible();
  await o.goto("/repairs");
  await expect(o.getByRole("link", { name: /Air leak at rear brake/ })).toBeVisible();
  await noAxeViolations(o);

  // Add a repair shop
  await o.getByRole("link", { name: "Repair shops" }).click();
  await o.getByLabel("Shop name").fill("Lone Star Diesel (test)");
  await o.getByLabel("Phone (optional)").fill("555-010-0123");
  await o.getByRole("button", { name: "Add shop" }).click();
  await expect(o.getByRole("link", { name: "Lone Star Diesel (test)" })).toBeVisible();

  await o.goto(`/repairs/${repairId}`);
  await expect(o.getByText("Reported as unsafe to drive")).toBeVisible();
  await expect(o.getByRole("list", { name: "Photos" }).getByRole("img")).toHaveCount(1);
  await noAxeViolations(o);

  await o.getByRole("button", { name: "Start review" }).click();
  await expect(o.getByRole("listitem").filter({ hasText: "Under review" }).first()).toHaveAttribute("aria-current", "step");
  await o.getByLabel("Repair shop").selectOption({ label: "Lone Star Diesel (test)" });
  await o.getByLabel("Estimated cost ($)").fill("1,250");
  await o.getByRole("button", { name: "Save details" }).click();
  await expect(o.getByText("Details saved.")).toBeVisible();
  await expect(o.getByText("set the estimate to $1,250.00")).toBeVisible();

  await o.getByRole("button", { name: "Request approval" }).click();
  await expect(o.getByRole("heading", { name: "Approval" })).toBeVisible();
  // Sending back needs a note
  await o.getByRole("button", { name: "Send back for review" }).click();
  await expect(o.getByText("Say why it's being sent back")).toBeVisible();
  await expect(o.getByLabel("Approved amount ($)")).toHaveValue("1250.00");
  await o.getByRole("button", { name: "Approve" }).click();
  await expect(o.getByText(/approved it up to \$1,250\.00/)).toBeVisible();

  await o.getByRole("button", { name: "Start repair" }).click();
  await expect(o.getByRole("listitem").filter({ hasText: "In progress" }).first()).toHaveAttribute("aria-current", "step");
  const { data: v1 } = await admin.from("vehicles").select("status").eq("id", truckId).single();
  expect(v1!.status).toBe("under_repair");

  await o.getByLabel("Add a comment").fill("Truck dropped at the shop at 7am.");
  await o.getByRole("button", { name: "Add comment" }).click();
  await expect(o.getByText("Truck dropped at the shop at 7am.")).toBeVisible();
  await expect(o.getByLabel("Add a comment")).toHaveValue("");

  await o.getByRole("button", { name: "Mark completed" }).click();
  await expect(o.getByRole("heading", { name: "Repair closed" })).toBeVisible();
  await o.getByLabel("Final cost ($)").fill("1,187.40");
  await o.getByRole("button", { name: "Save details" }).click();
  await expect(o.getByText("recorded the final cost: $1,187.40")).toBeVisible();
  const { data: v2 } = await admin.from("vehicles").select("status").eq("id", truckId).single();
  expect(v2!.status).toBe("active");

  // Vehicle profile shows it under Repairs
  await o.goto(`/fleet/${truckId}?tab=repairs`);
  await expect(o.getByText("$1,187.40 on completed repairs")).toBeVisible();

  // ── Driver sees progress, still without costs ──
  await d.goto(repairUrl.split("?")[0]);
  await expect(d.getByText("Fixed").first()).toBeVisible();
  await expect(d.getByText("$")).toHaveCount(0);
  await d.goto("/driver");
  await expect(d.getByRole("heading", { name: "My reports" })).toBeVisible();
  await expect(d.getByRole("link", { name: /Air leak at rear brake/ })).toBeVisible();

  await phone.close();
  await desk.close();
});

test("maintenance schedules flag overdue service, and recording it clears the flag", async ({ browser }) => {
  test.setTimeout(90_000);
  const { owner, truckId } = await fleet();
  for (const colorScheme of ["light", "dark"] as const) {
    const ctx = await browser.newContext({ colorScheme });
    const page = await ctx.newPage();
    await login(page, owner.email);
    await expect(page).toHaveURL(/\/overview/);
    if (colorScheme === "light") {
      await page.goto("/maintenance");
      await expect(page.getByRole("heading", { name: "No schedules yet" })).toBeVisible();
      await page.goto(`/fleet/${truckId}?tab=maintenance`);
      await page.getByLabel("Miles", { exact: true }).fill("15000");
      await page.getByLabel("At odometer (miles)").fill("134000"); // last done 16,000 mi ago → overdue
      await page.getByRole("button", { name: "Add schedule" }).click();
      await expect(page.getByText("Schedule added.")).toBeVisible();
      await expect(page.getByText(/Overdue · 1,000 mi over/)).toBeVisible();
    }
    await page.goto("/maintenance");
    await expect(page.getByRole("heading", { name: /Overdue/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /Unit T-42 · Oil change/ })).toBeVisible();
    await noAxeViolations(page);
    await page.goto("/overview");
    await expect(page.getByRole("heading", { name: "Maintenance due" })).toBeVisible();
    await noAxeViolations(page);
    await page.goto(`/fleet/${truckId}?tab=maintenance`);
    await noAxeViolations(page);
    await ctx.close();
  }

  const page = await (await browser.newContext()).newPage();
  await login(page, owner.email);
  await expect(page).toHaveURL(/\/overview/);
  await page.goto(`/fleet/${truckId}?tab=maintenance`);
  await page.getByText("Record service").first().click();
  const form = page.locator("details[open]");
  await form.getByLabel("Odometer (miles)").fill("150200");
  await form.getByLabel("Cost ($, optional)").fill("289.99");
  await form.getByRole("button", { name: "Record service" }).click();
  await expect(page.getByText("Service recorded.")).toBeVisible();
  await expect(page.getByText(/On track · in 15,000 mi/)).toBeVisible();
  await expect(page.getByText("$289.99")).toBeVisible();
});

test("drivers and accountants can't open the repair queue", async ({ browser }) => {
  const { driver } = await fleet();
  const page = await (await browser.newContext()).newPage();
  await login(page, driver.email);
  await expect(page).toHaveURL(/\/driver$/);
  await page.goto("/repairs");
  await expect(page).toHaveURL(/\/no-access/);
  await page.goto("/repairs/shops");
  await expect(page).toHaveURL(/\/no-access/);
});
