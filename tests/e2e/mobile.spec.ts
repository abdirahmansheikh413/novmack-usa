import { expect, test } from "@playwright/test";

test("marketing site works on a phone: menu opens, no sideways scroll", async ({ page }) => {
  await page.goto("/");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("navigation", { name: "Mobile" }).getByRole("link", { name: "Driver solutions" }).click();
  await expect(page).toHaveURL(/\/driver-solutions/);
});

test("forms are usable on a phone", async ({ page }) => {
  await page.goto("/register");
  const box = await page.getByRole("button", { name: "Create account" }).boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(44);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
