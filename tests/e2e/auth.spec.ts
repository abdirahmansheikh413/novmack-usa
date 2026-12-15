import { expect, test } from "@playwright/test";
import { admin, confirmLinkFor, uniqueEmail } from "./support";

const PASSWORD = "Truckstop2026";

test("signed-out users are sent to login from protected pages", async ({ page }) => {
  for (const path of ["/overview", "/settings", "/fleet", "/onboarding", "/driver"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login\?next=/);
  }
});

test("login rejects wrong credentials without revealing which part was wrong", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("nobody@example.test");
  await page.getByLabel("Password").fill("WrongPassw0rd");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByText("That email and password don't match an account.")).toBeVisible();
});

test("register enforces the password policy", async ({ page }) => {
  await page.goto("/register");
  await page.getByLabel("Full name").fill("Weak Pass");
  await page.getByLabel("Work email").fill(uniqueEmail("weak"));
  await page.getByLabel("Password").fill("short");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Use at least 10 characters")).toBeVisible();
});

test("owner registers, verifies email, creates an organization, signs out and back in", async ({ page }) => {
  const email = uniqueEmail("owner");

  // Register
  await page.goto("/register");
  await page.getByLabel("Full name").fill("Dana Ruiz");
  await page.getByLabel("Work email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/verify-email\?sent=1/);
  await expect(page.getByRole("heading", { name: "Check your inbox" })).toBeVisible();

  // Can't log in before verifying
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL(/\/verify-email/);

  // Verify via the emailed link
  const link = await confirmLinkFor(email);
  await page.goto(link);
  await expect(page).toHaveURL(/\/onboarding/);
  await expect(page.getByLabel("Contact email")).toHaveValue(email);

  // Onboarding: validation, then success
  await page.getByRole("button", { name: "Create organization" }).click();
  await expect(page.getByText("Enter your company name")).toBeVisible();
  await page.getByLabel("Company name").fill("Ruiz Freight (test)");
  await page.getByLabel("Fleet size").fill("14");
  await page.getByLabel("Street address").fill("100 Main St");
  await page.getByLabel("City").fill("Dallas");
  await page.getByLabel("State").fill("TX");
  await page.getByLabel("ZIP code").fill("75201");
  await page.getByRole("button", { name: "Create organization" }).click();
  await expect(page).toHaveURL(/\/overview/);
  await expect(page.getByRole("heading", { name: "Welcome, Dana" })).toBeVisible();
  await expect(page.getByText("Fleet owner").first()).toBeVisible();

  // Persisted in the database, not just the UI
  const { data: users } = await admin.auth.admin.listUsers({ perPage: 200 });
  const uid = users.users.find((u) => u.email === email)!.id;
  const { data: m } = await admin.from("organization_memberships").select("role, organizations(name, fleet_size)").eq("user_id", uid).single();
  expect(m?.role).toBe("owner");
  expect(m?.organizations).toEqual({ name: "Ruiz Freight (test)", fleet_size: 14 });

  // Data survives a refresh; onboarding is skipped once done
  await page.reload();
  await expect(page.getByRole("heading", { name: "Welcome, Dana" })).toBeVisible();
  await page.goto("/onboarding");
  await expect(page).toHaveURL(/\/overview/);

  // A new organization starts with an empty Invoice Cloud that says what to do next
  await page.goto("/invoices");
  await expect(page.getByRole("heading", { name: "No invoices yet" })).toBeVisible();

  // Profile update persists
  await page.goto("/settings");
  await page.getByLabel("Phone (optional)", { exact: true }).fill("555-010-0199");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByRole("status")).toHaveText("Profile saved.");
  await page.reload();
  await expect(page.getByLabel("Phone (optional)", { exact: true })).toHaveValue("555-010-0199");

  // Sign out, then protected pages redirect
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login/);
  await page.goto("/overview");
  await expect(page).toHaveURL(/\/login/);

  // Log back in, landing where they were headed
  await page.goto("/login?next=/settings");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL(/\/settings/);
});

test("password reset works end to end", async ({ page }) => {
  const email = uniqueEmail("reset");
  await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true, user_metadata: { full_name: "Reset User" } });

  await page.goto("/forgot-password");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByRole("status")).toContainText("reset link is on its way");

  await page.goto(await confirmLinkFor(email));
  await expect(page).toHaveURL(/\/reset-password/);
  await page.getByLabel("New password", { exact: true }).fill("NewTruckstop2027");
  await page.getByLabel("Confirm new password").fill("NewTruckstop2027");
  await page.getByRole("button", { name: "Set new password" }).click();
  // No organization yet, so the app sends them to onboarding.
  await expect(page).toHaveURL(/\/onboarding/);
});

test("expired or tampered email links are rejected", async ({ page }) => {
  await page.goto("/auth/confirm?token_hash=not-a-real-token&type=email&next=/onboarding");
  await expect(page).toHaveURL(/\/login\?error=link/);
  await expect(page.getByText(/invalid or has expired/)).toBeVisible();
});

test("open redirects are blocked after login", async ({ page }) => {
  await page.goto("/auth/confirm?token_hash=x&type=email&next=https://evil.example");
  await expect(page).toHaveURL(/localhost:3000\/login/);
});
