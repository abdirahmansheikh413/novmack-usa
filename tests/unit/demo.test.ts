import { describe, expect, it } from "vitest";
import { DEMO_ACCOUNTS, DEMO_ORG_ID, DEMO_ROLES, demoEnabled, isDemoOrg } from "@/lib/demo";

describe("demo mode", () => {
  it("is on only for exactly DEMO_MODE=on", () => {
    expect(demoEnabled({ DEMO_MODE: "on" })).toBe(true);
    for (const v of [undefined, "", "off", "ON", "true", "1", " on"]) expect(demoEnabled({ DEMO_MODE: v })).toBe(false);
  });

  it("recognises only the demo company", () => {
    expect(isDemoOrg(DEMO_ORG_ID)).toBe(true);
    expect(isDemoOrg("00000000-0000-4000-b000-000000000002")).toBe(false);
    expect(isDemoOrg(null)).toBe(false);
  });

  it("uses only reserved .test addresses and lands each role on its home page", () => {
    for (const r of DEMO_ROLES) expect(DEMO_ACCOUNTS[r].email).toMatch(/@demo\.novmack\.test$/);
    expect(DEMO_ACCOUNTS.driver.landing).toBe("/driver");
    expect(DEMO_ACCOUNTS.accountant.landing).toBe("/invoices");
  });
});
