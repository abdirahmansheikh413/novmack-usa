import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";

/** Same standard as the other suites: no serious or critical WCAG 2 A/AA problems. */
async function a11y(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
}

// Needs DEMO_MODE=on in .env.local when the app is built (the local default).
test("visitors try the demo as owner and driver, with invitations switched off", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Try the demo" }).first().click();
  await expect(page.getByRole("heading", { name: "Look around with a sample fleet" })).toBeVisible();
  await a11y(page);

  await page.getByRole("button", { name: "Try as fleet owner" }).click();
  await expect(page).toHaveURL(/\/overview$/);
  await expect(page.getByRole("note")).toContainText("sample data shared with other visitors");
  await expect(page.getByText("Demo Fleet (fictional)").first()).toBeVisible();
  await a11y(page);

  await page.goto("/settings/team");
  await page.getByLabel("Email").fill("someone@example.test");
  await page.getByRole("button", { name: "Create invitation" }).click();
  await expect(page.getByText("Invitations are turned off in the demo.")).toBeVisible();
  await expect(page.getByLabel("Invitation link")).toHaveCount(0);

  // Switch role from the banner.
  await page.getByRole("link", { name: "Switch role" }).click();
  await page.getByRole("button", { name: "Try as driver" }).click();
  await expect(page).toHaveURL(/\/driver$/);
  await expect(page.getByRole("heading", { name: "Hi, Leon" })).toBeVisible();
  await expect(page.getByRole("note")).toBeVisible();
});

test("the demo logins can't be signed in to with a guessed password", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("owner@demo.novmack.test");
  await page.getByLabel("Password").fill("demo");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByText("That email and password don't match an account.")).toBeVisible();
});
