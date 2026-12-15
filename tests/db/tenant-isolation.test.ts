import { randomBytes } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { addMember, admin, anon, makeOrg, makeUser, ORG_INPUT } from "./helpers";

/**
 * Proves the database itself enforces tenant isolation and roles (R-ROLE-2, SECURITY.md).
 * Each test signs in as a real user against the local Supabase stack; the service role is
 * used only to set up fixtures.
 */
let ownerA: Awaited<ReturnType<typeof makeUser>>;
let managerA: Awaited<ReturnType<typeof makeUser>>;
let ownerB: Awaited<ReturnType<typeof makeUser>>;
let orgA: string;
let orgB: string;

beforeAll(async () => {
  ownerA = await makeUser({ name: "Owner A" });
  managerA = await makeUser({ name: "Manager A" });
  ownerB = await makeUser({ name: "Owner B" });
  orgA = await makeOrg(ownerA.client, "Alpha Freight");
  orgB = await makeOrg(ownerB.client, "Bravo Hauling");
  await addMember(orgA, managerA.id, "manager");
});

describe("organization creation", () => {
  it("makes the creator owner and sets their active organization", async () => {
    const { data: m } = await ownerA.client.from("organization_memberships").select("role").eq("organization_id", orgA).eq("user_id", ownerA.id).single();
    expect(m?.role).toBe("owner");
    const { data: p } = await ownerA.client.from("profiles").select("active_organization_id").eq("id", ownerA.id).single();
    expect(p?.active_organization_id).toBe(orgA);
  });

  it("refuses callers who are not signed in", async () => {
    // Unverified users cannot get a session at all (enable_confirmations), so this is the path they hit.
    // The RPC's own email_confirmed_at check is defence in depth behind that.
    const u = await makeUser({ verified: false });
    const { error } = await anon().rpc("create_organization", { ...ORG_INPUT, p_name: "Nope LLC" });
    expect(error).not.toBeNull();
    const { count } = await admin.from("organization_memberships").select("id", { count: "exact", head: true }).eq("user_id", u.id);
    expect(count).toBe(0);
  });

  it("unverified users cannot sign in", async () => {
    const u = await makeUser({ verified: false });
    const { error } = await anon().auth.signInWithPassword({ email: u.email, password: "testPassw0rd!" });
    expect(error?.code).toBe("email_not_confirmed");
  });

  it("allows only one organization per user in Phase 1", async () => {
    const { error } = await ownerA.client.rpc("create_organization", { ...ORG_INPUT, p_name: "Second Co" });
    expect(error?.message).toMatch(/already belong/);
  });

  it("rejects invalid data at the database level", async () => {
    const u = await makeUser();
    const { error } = await u.client.rpc("create_organization", { ...ORG_INPUT, p_name: "Zero Fleet", p_fleet_size: 0 });
    expect(error).not.toBeNull();
  });

  it("cannot be bypassed with a direct insert", async () => {
    const u = await makeUser();
    const { error } = await u.client.from("organizations").insert({
      name: "Sneaky Co", contact_name: "X Y", contact_email: "x@example.test", fleet_size: 1,
      address_line1: "1 A St", city: "Austin", state: "TX", postal_code: "73301",
    });
    expect(error).not.toBeNull();
  });
});

describe("cross-tenant isolation", () => {
  it("users cannot read another organization", async () => {
    const { data } = await ownerB.client.from("organizations").select("id").eq("id", orgA);
    expect(data).toEqual([]);
    const { data: all } = await ownerB.client.from("organizations").select("id");
    expect(all?.map((o) => o.id)).toEqual([orgB]);
  });

  it("users cannot read another organization's members or profiles", async () => {
    const { data: members } = await ownerB.client.from("organization_memberships").select("id").eq("organization_id", orgA);
    expect(members).toEqual([]);
    const { data: profiles } = await ownerB.client.from("profiles").select("id").in("id", [ownerA.id, managerA.id]);
    expect(profiles).toEqual([]);
  });

  it("colleagues can see each other's profiles", async () => {
    const { data } = await managerA.client.from("profiles").select("id").eq("id", ownerA.id);
    expect(data).toHaveLength(1);
  });

  it("users cannot update another organization", async () => {
    await ownerB.client.from("organizations").update({ name: "Hijacked" }).eq("id", orgA);
    const { data } = await admin.from("organizations").select("name").eq("id", orgA).single();
    expect(data?.name).toBe("Alpha Freight");
  });

  it("users cannot point their profile at another organization", async () => {
    const { error } = await ownerB.client.from("profiles").update({ active_organization_id: orgA }).eq("id", ownerB.id);
    expect(error).not.toBeNull();
  });

  it("users cannot add themselves to another organization", async () => {
    const { error } = await ownerB.client.from("organization_memberships").insert({ organization_id: orgA, user_id: ownerB.id, role: "owner" });
    expect(error).not.toBeNull();
  });

  it("users cannot edit someone else's profile", async () => {
    await managerA.client.from("profiles").update({ full_name: "Changed" }).eq("id", ownerA.id);
    const { data } = await admin.from("profiles").select("full_name").eq("id", ownerA.id).single();
    expect(data?.full_name).toBe("Owner A");
  });
});

describe("roles inside an organization", () => {
  it("managers cannot change organization settings", async () => {
    await managerA.client.from("organizations").update({ fleet_size: 999 }).eq("id", orgA);
    const { data } = await admin.from("organizations").select("fleet_size").eq("id", orgA).single();
    expect(data?.fleet_size).toBe(12);
  });

  it("managers cannot promote themselves", async () => {
    await managerA.client.from("organization_memberships").update({ role: "owner" }).eq("organization_id", orgA).eq("user_id", managerA.id);
    const { data } = await admin.from("organization_memberships").select("role").eq("organization_id", orgA).eq("user_id", managerA.id).single();
    expect(data?.role).toBe("manager");
  });

  it("only owners can invite managers (managers may invite drivers, see fleet.test.ts)", async () => {
    const hash = "\\x" + randomBytes(32).toString("hex");
    const { error: mgr } = await managerA.client.from("organization_invitations").insert({ organization_id: orgA, email: "new@example.test", role: "manager", token_hash: hash, invited_by: managerA.id });
    expect(mgr).not.toBeNull();
    const { error: own } = await ownerA.client.from("organization_invitations").insert({ organization_id: orgA, email: "new@example.test", role: "manager", token_hash: hash, invited_by: ownerA.id });
    expect(own).toBeNull();
  });

  it("invitations can never grant the owner role", async () => {
    const hash = "\\x" + randomBytes(32).toString("hex");
    const { error } = await ownerA.client.from("organization_invitations").insert({ organization_id: orgA, email: "boss@example.test", role: "owner", token_hash: hash, invited_by: ownerA.id });
    expect(error).not.toBeNull();
  });

  it("the last owner cannot be demoted or revoked", async () => {
    const { error } = await ownerA.client.from("organization_memberships").update({ role: "manager" }).eq("organization_id", orgA).eq("user_id", ownerA.id);
    expect(error?.message).toMatch(/at least one owner/);
  });
});

describe("audit log", () => {
  it("records organization creation and is visible to that org's owner only", async () => {
    const { data: mine } = await ownerA.client.from("audit_logs").select("action, entity").eq("organization_id", orgA);
    expect(mine?.some((r) => r.entity === "organizations" && r.action === "insert")).toBe(true);
    const { data: manager } = await managerA.client.from("audit_logs").select("id").eq("organization_id", orgA);
    expect(manager).toEqual([]);
    const { data: other } = await ownerB.client.from("audit_logs").select("id").eq("organization_id", orgA);
    expect(other).toEqual([]);
  });

  it("cannot be written or erased by users", async () => {
    const { error } = await ownerA.client.from("audit_logs").insert({ organization_id: orgA, action: "fake", entity: "x" });
    expect(error).not.toBeNull();
    await ownerA.client.from("audit_logs").delete().eq("organization_id", orgA);
    const { count } = await admin.from("audit_logs").select("id", { count: "exact", head: true }).eq("organization_id", orgA);
    expect(count).toBeGreaterThan(0);
  });
});

describe("server-only tables and functions", () => {
  it("anonymous and signed-in users cannot read or write demo requests", async () => {
    await admin.from("demo_requests").insert({ source: "demo", name: "Lead Person", email: "lead@example.test" });
    for (const c of [anon(), ownerA.client]) {
      const { data } = await c.from("demo_requests").select("id");
      expect(data ?? []).toEqual([]);
      const { error } = await c.from("demo_requests").insert({ source: "demo", name: "Spam Bot", email: "spam@example.test" });
      expect(error).not.toBeNull();
    }
  });

  it("users cannot call the rate limiter (so they can't reset or spoof it)", async () => {
    const { error } = await ownerA.client.rpc("rate_limit_hit", { p_key: "x", p_max: 1, p_window_seconds: 60 });
    expect(error).not.toBeNull();
  });

  it("the rate limiter blocks after the limit", async () => {
    const key = `test:${Date.now()}`;
    const results = [];
    for (let i = 0; i < 4; i++) results.push((await admin.rpc("rate_limit_hit", { p_key: key, p_max: 3, p_window_seconds: 600 })).data);
    expect(results).toEqual([true, true, true, false]);
  });
});
