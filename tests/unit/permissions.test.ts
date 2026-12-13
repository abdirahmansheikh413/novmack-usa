import { describe, expect, it } from "vitest";
import { can, homeFor, ROLES } from "@/lib/auth/permissions";
import { DASHBOARD_NAV } from "@/lib/navigation";

describe("role permissions (ARCHITECTURE.md matrix)", () => {
  it("only owners manage members and read the audit log", () => {
    for (const r of ROLES) {
      expect(can(r, "members.manage")).toBe(r === "owner");
      expect(can(r, "audit.read")).toBe(r === "owner");
    }
  });
  it("drivers can report repairs but not manage them, and never see invoices", () => {
    expect(can("driver", "repairs.report")).toBe(true);
    expect(can("driver", "repairs.manage")).toBe(false);
    expect(can("driver", "invoices.read")).toBe(false);
    expect(can("driver", "expenses.read")).toBe(false);
  });
  it("accountants handle invoices and expenses but not vehicles or repairs", () => {
    expect(can("accountant", "invoices.write")).toBe(true);
    expect(can("accountant", "expenses.read")).toBe(true);
    expect(can("accountant", "vehicles.write")).toBe(false);
    expect(can("accountant", "repairs.manage")).toBe(false);
  });
  it("managers run operations but not org settings", () => {
    expect(can("manager", "vehicles.write")).toBe(true);
    expect(can("manager", "repairs.manage")).toBe(true);
    expect(can("manager", "org.manage")).toBe(false);
  });
  it("no role means no access", () => {
    expect(can(null, "vehicles.read")).toBe(false);
  });
  it("drivers land on the mobile portal", () => {
    expect(homeFor("driver")).toBe("/driver");
    expect(homeFor("owner")).toBe("/overview");
  });
  it("driver navigation hides financial sections", () => {
    const visible = DASHBOARD_NAV.filter((n) => !n.capability || can("driver", n.capability)).map((n) => n.href);
    expect(visible).not.toContain("/invoices");
    expect(visible).not.toContain("/expenses");
    expect(visible).not.toContain("/drivers");
  });
});
