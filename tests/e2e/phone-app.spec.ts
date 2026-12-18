import { devices, expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { admin, uniqueEmail } from "./support";

const PASSWORD = "Truckstop2026";
const ORG = { p_contact_name: "Dana Ruiz", p_contact_email: "dana@example.test", p_contact_phone: "", p_fleet_size: 8, p_address_line1: "100 Main St", p_address_line2: "", p_city: "Dallas", p_state: "TX", p_postal_code: "75201", p_country: "US", p_language: "en" };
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

async function driverWithTruck() {
  const owner = await user("pwa-owner", "Dana Ruiz");
  const client = createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  await client.auth.signInWithPassword({ email: owner.email, password: PASSWORD });
  const { data: org, error } = await client.rpc("create_organization", { ...ORG, p_name: `Phone Co ${Date.now().toString(36)}` });
  if (error) throw error;
  const { data: truck } = await client
    .from("vehicles")
    .insert({ organization_id: org!, created_by: owner.id, unit_number: "PWA-1", make: "Volvo", model: "VNL", year: 2022, category: "semi_truck" })
    .select("id")
    .single();
  const driver = await user("pwa-driver", "Ana Lopez");
  await admin.from("organization_memberships").insert({ organization_id: org!, user_id: driver.id, role: "driver" });
  await admin.from("profiles").update({ active_organization_id: org! }).eq("id", driver.id);
  const { data: d } = await client.from("drivers").insert({ organization_id: org!, full_name: "Ana Lopez", user_id: driver.id }).select("id").single();
  const { error: e2 } = await client.rpc("assign_vehicle", { p_vehicle: truck!.id, p_driver: d!.id });
  if (e2) throw e2;
  return { driver, truckId: truck!.id };
}

async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
}

test("manifest makes the app installable and opens on the driver's truck", async ({ request }) => {
  const m = await (await request.get("/manifest.webmanifest")).json();
  expect(m).toMatchObject({ display: "standalone", start_url: "/driver", scope: "/" });
  expect(m.icons.some((i: { purpose?: string }) => i.purpose === "maskable")).toBe(true);
  expect(m.shortcuts.map((s: { url: string }) => s.url)).toEqual(["/driver/report", "/driver/receipt"]);
  const sw = await request.get("/sw.js");
  expect(sw.headers()["cache-control"]).toContain("no-cache");
});

test("with no signal a driver saves a report and a receipt on the phone; both send once, when back online", async ({ browser }) => {
  test.setTimeout(120_000);
  const { driver, truckId } = await driverWithTruck();
  const phone = await browser.newContext({ ...devices["iPhone 13"] });
  const d = await phone.newPage();
  await login(d, driver.email);
  await expect(d).toHaveURL(/\/driver$/);

  // iPhone Safari gets the two-step install help; "Not now" hides it.
  await expect(d.getByRole("heading", { name: "Install Abdirahman on this phone" })).toBeVisible();
  const axe = await new AxeBuilder({ page: d }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
  await d.getByRole("button", { name: "Not now" }).click();
  await expect(d.getByRole("heading", { name: "Install Abdirahman on this phone" })).toBeHidden();

  // The service worker keeps the driver pages (and their files) ready for no signal.
  await d.waitForFunction(
    async () => Boolean(navigator.serviceWorker.controller) && Boolean(await caches.match("/driver/report")) && Boolean(await caches.match("/driver/receipt")),
    undefined,
    { timeout: 30_000 },
  );

  // ── Signal lost ──
  await phone.setOffline(true);
  await d.goto("/driver/report");
  await expect(d.getByText(/No signal\. You can still report a problem/)).toBeVisible();
  await d.getByLabel("What's wrong?").fill("Coolant leak under the cab, dripping steadily onto the left front tire");
  await d.getByLabel("Details").fill("Puddle under the engine after parking at the rest area.");
  await d.locator('input[type="file"]').setInputFiles({ name: "leak.jpg", mimeType: "image/jpeg", buffer: JPEG });
  await d.getByRole("button", { name: "Send report" }).click();
  await expect(d).toHaveURL(/\/driver\?saved=report/);
  const waiting = d.getByRole("region", { name: "Waiting to send" });
  await expect(waiting).toBeVisible();
  await expect(waiting.getByText("Coolant leak under the cab, dripping steadily onto the left front tire")).toBeVisible();
  await expect(waiting.getByText(/Problem report · 1 photo/)).toBeVisible();
  expect(await d.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await d.goto("/driver/receipt");
  await d.locator('input[type="file"]').setInputFiles({ name: "diesel.jpg", mimeType: "image/jpeg", buffer: Buffer.concat([JPEG, Buffer.from("pwa")]) });
  await d.getByLabel("Where was it bought?").fill("Truck Stop 44 (test)");
  await d.getByLabel("Total ($)").fill("312.40");
  await d.getByRole("button", { name: "Send receipt" }).click();
  await expect(d).toHaveURL(/\/driver\?saved=receipt/);
  await expect(waiting.getByText("Truck Stop 44 (test) · $312.40")).toBeVisible();
  await expect(waiting.getByRole("listitem")).toHaveCount(2);
  expect(await d.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  // Nothing reached the server.
  expect((await admin.from("repair_requests").select("id").eq("vehicle_id", truckId)).data).toHaveLength(0);

  // ── Signal back ──
  await phone.setOffline(false);
  await expect(waiting).toBeHidden({ timeout: 30_000 });
  const { data: repairs } = await admin.from("repair_requests").select("id, title").eq("vehicle_id", truckId);
  expect(repairs).toEqual([{ id: expect.any(String), title: "Coolant leak under the cab, dripping steadily onto the left front tire" }]);
  const { count: photos } = await admin.from("documents").select("id", { count: "exact", head: true }).eq("repair_request_id", repairs![0].id);
  expect(photos).toBe(1);
  const { data: receipts } = await admin.from("invoices").select("vendor_name, total_cents, needs_review").eq("vehicle_id", truckId);
  expect(receipts).toEqual([{ vendor_name: "Truck Stop 44 (test)", total_cents: 31_240, needs_review: true }]);
  await d.reload();
  await expect(d.getByText("Coolant leak under the cab, dripping steadily onto the left front tire")).toBeVisible();
  await expect(d.getByText("Truck Stop 44 (test)")).toBeVisible();

  // Signing out removes the saved driver pages from the phone.
  await d.getByRole("button", { name: "Sign out" }).click();
  await expect(d).toHaveURL(/\/login/);
  await expect.poll(() => d.evaluate(async () => Boolean(await caches.match("/driver")))).toBe(false);
});
