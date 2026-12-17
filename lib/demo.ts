/**
 * Demo mode: a fictional company on the live site that visitors can try without an account.
 * The company and its four logins are loaded by supabase/demo/demo_company.sql (fixed ids below).
 * The "Try the demo" page signs visitors in only while DEMO_MODE=on is set on the server.
 */
export const DEMO_ORG_ID = "00000000-0000-4000-b000-000000000001";

export const DEMO_ROLES = ["owner", "manager", "accountant", "driver"] as const;
export type DemoRole = (typeof DEMO_ROLES)[number];

export const DEMO_ACCOUNTS: Record<DemoRole, { email: string; label: string; landing: string; blurb: string }> = {
  owner: { email: "owner@demo.novmack.test", label: "Fleet owner", landing: "/overview", blurb: "Everything: spending, approvals, the whole fleet." },
  manager: { email: "manager@demo.novmack.test", label: "Fleet manager", landing: "/overview", blurb: "Day-to-day vehicles, drivers, repairs and maintenance." },
  accountant: { email: "accountant@demo.novmack.test", label: "Accountant", landing: "/overview", blurb: "Invoices, driver receipts and expense reports." },
  driver: { email: "driver@demo.novmack.test", label: "Driver", landing: "/driver", blurb: "The phone app: report a problem, send a receipt." },
};

/** On only when DEMO_MODE is exactly "on". Read on the server; changing it in Vercel needs a redeploy. */
export function demoEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.DEMO_MODE === "on";
}

export function isDemoOrg(organizationId: string | null | undefined): boolean {
  return organizationId === DEMO_ORG_ID;
}

/** Shown when a demo visitor tries something that's switched off in the demo. */
export const DEMO_OFF = {
  upload: "File uploads are turned off in the demo.",
  invite: "Invitations are turned off in the demo.",
} as const;
