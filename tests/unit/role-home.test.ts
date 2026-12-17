import { describe, expect, it } from "vitest";
import { DASHBOARD_NAV } from "@/lib/navigation";
import { can } from "@/lib/auth/permissions";
import { categoryTotals, compareText, dueBucket, invoicesToChase, monthWindow, NAV_ORDER, orderNav } from "@/lib/role-home";

describe("monthWindow", () => {
  it("compares this month so far with the same days of last month", () => {
    expect(monthWindow("2026-12-17")).toEqual({ thisFrom: "2026-12-01", thisTo: "2026-12-17", lastFrom: "2026-11-01", lastTo: "2026-11-30", lastSameDay: "2026-11-17" });
  });
  it("crosses the year and clamps to a shorter month", () => {
    expect(monthWindow("2026-01-05")).toMatchObject({ lastFrom: "2025-12-01", lastTo: "2025-12-31", lastSameDay: "2025-12-05" });
    expect(monthWindow("2026-03-31")).toMatchObject({ lastFrom: "2026-02-01", lastTo: "2026-02-28", lastSameDay: "2026-02-28" });
  });
});

describe("compareText", () => {
  it("describes the change in plain words", () => {
    expect(compareText(11200, 10000)).toBe("Up 12% on last month by this date");
    expect(compareText(9000, 10000)).toBe("Down 10% on last month by this date");
    expect(compareText(10000, 10000)).toBe("Same as last month by this date");
    expect(compareText(500, 0)).toBe("Nothing spent last month by this date");
    expect(compareText(0, 0)).toBe("No spending yet");
  });
});

describe("invoices to chase", () => {
  const today = "2026-12-17";
  it("buckets by due date", () => {
    expect(dueBucket("2026-12-16", today)).toBe("overdue");
    expect(dueBucket("2026-12-17", today)).toBe("soon");
    expect(dueBucket("2026-12-31", today)).toBe("soon");
    expect(dueBucket("2027-01-01", today)).toBe("later");
    expect(dueBucket(null, today)).toBe("no_date");
  });
  it("lists overdue first, oldest first, then due soon, and leaves the rest out", () => {
    const rows = [
      { id: "later", due_on: "2027-02-01" },
      { id: "soon-b", due_on: "2026-12-30" },
      { id: "late-new", due_on: "2026-12-10" },
      { id: "none", due_on: null },
      { id: "soon-a", due_on: "2026-12-20" },
      { id: "late-old", due_on: "2026-11-01" },
    ];
    expect(invoicesToChase(rows, today).map((r) => [r.id, r.bucket])).toEqual([
      ["late-old", "overdue"],
      ["late-new", "overdue"],
      ["soon-a", "soon"],
      ["soon-b", "soon"],
    ]);
  });
});

it("adds up spending per category", () => {
  expect(
    categoryTotals([
      { category: "repair", total_cents: 100 },
      { category: "fuel", total_cents: 50 },
      { category: "repair", total_cents: 25 },
    ]),
  ).toEqual({ repair: 125, fuel: 50 });
});

describe("sidebar order", () => {
  const visible = (role: "owner" | "manager" | "accountant") => orderNav(DASHBOARD_NAV.filter((n) => !n.capability || can(role, n.capability)), role).map((n) => n.href);

  it("puts each role's main tools first", () => {
    expect(visible("owner").slice(0, 3)).toEqual(["/overview", "/repairs", "/expenses"]);
    expect(visible("manager").slice(0, 3)).toEqual(["/overview", "/repairs", "/maintenance"]);
    expect(visible("accountant").slice(0, 3)).toEqual(["/overview", "/invoices", "/expenses"]);
  });

  it("only reorders: every link a role may use is still there, and nothing else", () => {
    for (const role of ["owner", "manager", "accountant"] as const) {
      const allowed = DASHBOARD_NAV.filter((n) => !n.capability || can(role, n.capability)).map((n) => n.href);
      expect([...visible(role)].sort()).toEqual([...allowed].sort());
      // Every allowed page has a place in that role's order, so none falls to the end by accident.
      for (const href of allowed) expect(NAV_ORDER[role]).toContain(href);
    }
    expect(visible("accountant")).not.toContain("/repairs");
  });
});
