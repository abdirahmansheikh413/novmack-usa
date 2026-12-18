import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { admin, uniqueEmail } from "./support";

const PAGES = ["/", "/features", "/fleet-solutions", "/driver-solutions", "/about", "/contact", "/demo", "/login", "/register", "/privacy", "/terms"];

for (const path of PAGES) {
  test(`${path} loads with no serious accessibility violations`, async ({ page }) => {
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    await expect(page.locator("h1").first()).toBeVisible();
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(", ")}`)).toEqual([]);
  });
}

test("homepage shows the required headline and supporting text", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Your Fleet. Your Repairs. Your Business. One Platform.");
  await expect(page.getByText("Take control of your commercial fleet with centralized vehicle management")).toBeVisible();
});

test("dashboard preview is interactive", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("tab", { name: "Repairs" }).click();
  await expect(page.getByRole("tabpanel").getByText("Air dryer leak")).toBeVisible();
  await page.getByRole("tab", { name: "Overview" }).click();
  await page.getByRole("button", { name: "12 months" }).click();
  await expect(page.getByRole("button", { name: "12 months" })).toHaveAttribute("aria-pressed", "true");
});

test("demo request validates, then saves to the database", async ({ page }) => {
  await page.goto("/demo");
  await page.getByRole("button", { name: "Request a demo" }).click();
  await expect(page.getByText("Choose a fleet size")).toBeVisible();

  const email = uniqueEmail("demo");
  await page.getByLabel("Full name").fill("Dana Ruiz");
  await page.getByLabel("Company").fill("Ruiz Freight (test)");
  await page.getByLabel("Work email").fill(email);
  await page.getByLabel("Fleet size").selectOption("11-50");
  await page.getByRole("button", { name: "Request a demo" }).click();
  await expect(page.getByRole("status")).toContainText("demo request is in");

  const { data } = await admin.from("demo_requests").select("company, fleet_size, source").eq("email", email).single();
  expect(data).toEqual({ company: "Ruiz Freight (test)", fleet_size: "11-50", source: "demo" });
});

test("security headers are set", async ({ request }) => {
  const res = await request.get("/");
  const h = res.headers();
  expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["x-powered-by"]).toBeUndefined();
});

test("PWA manifest and icons are served", async ({ request }) => {
  const m = await (await request.get("/manifest.webmanifest")).json();
  expect(m.name).toBe("Abdirahman USA");
  expect((await request.get("/icons/512.png")).headers()["content-type"]).toBe("image/png");
});

test.describe("dark mode", () => {
  test.use({ colorScheme: "dark" });
  for (const path of ["/", "/features", "/login", "/register", "/demo"]) {
    test(`${path} has no serious accessibility violations in dark mode`, async ({ page }) => {
      await page.goto(path);
      await expect(page.locator("html")).toHaveClass(/dark/);
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(", ")}`)).toEqual([]);
    });
  }
});
