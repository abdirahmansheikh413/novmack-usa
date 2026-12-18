import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { afterAll, describe, expect, it } from "vitest";
import { admin, anon, makeOrg, makeUser } from "./helpers";
import { DEMO_ORG_ID } from "@/lib/demo";

// Runs the real SQL files the way they'd be pasted into the Supabase SQL editor.
const psql = (sql: string) =>
  execFileSync("docker", ["exec", "-i", "supabase_db_abdirahman-usa", "psql", "-U", "postgres", "-v", "ON_ERROR_STOP=1", "-q"], { input: sql, stdio: ["pipe", "pipe", "pipe"] }).toString();
const file = (name: string) => readFileSync(`supabase/demo/${name}`, "utf8");

async function demoCounts() {
  const n = async (table: "vehicles" | "invoices" | "repair_requests" | "drivers") =>
    (await admin.from(table).select("id", { count: "exact", head: true }).eq("organization_id", DEMO_ORG_ID)).count;
  const { data } = await admin.from("profiles").select("id").like("email", "%@demo.novmack.test");
  return { vehicles: await n("vehicles"), invoices: await n("invoices"), repairs: await n("repair_requests"), drivers: await n("drivers"), logins: data?.length };
}

describe("demo company SQL", () => {
  afterAll(() => {
    // Leave the local demo logins usable with the documented local password (what seed.sql does).
    psql(file("demo_company.sql"));
    psql("update auth.users set encrypted_password = extensions.crypt('DemoFleet2026', extensions.gen_salt('bf')) where email like '%@demo.novmack.test';");
  });

  it("removes only the demo, reloads it, and a second load changes nothing", async () => {
    const owner = await makeUser();
    const realOrg = await makeOrg(owner.client, "Real Fleet (test)");
    await owner.client.from("vehicles").insert({ organization_id: realOrg, created_by: owner.id, unit_number: "R1", make: "Ford", model: "F-150", year: 2022, category: "other" }).throwOnError();

    psql(file("remove_demo.sql"));
    expect(await demoCounts()).toEqual({ vehicles: 0, invoices: 0, repairs: 0, drivers: 0, logins: 0 });
    // The real company and its data are untouched.
    expect((await admin.from("vehicles").select("id").eq("organization_id", realOrg)).data).toHaveLength(1);

    psql(file("demo_company.sql"));
    const loaded = { vehicles: 10, invoices: 15, repairs: 5, drivers: 6, logins: 4 };
    expect(await demoCounts()).toEqual(loaded);
    psql(file("demo_company.sql"));
    expect(await demoCounts()).toEqual(loaded);

    // Loaded the live way, the logins have a random password: the local one doesn't work.
    const { error } = await anon().auth.signInWithPassword({ email: "owner@demo.novmack.test", password: "DemoFleet2026" });
    expect(error).not.toBeNull();
  });

  it("an organization with data can be deleted (audit rows no longer block it)", async () => {
    const owner = await makeUser();
    const org = await makeOrg(owner.client, "Short-lived Fleet (test)");
    await owner.client.from("vehicles").insert({ organization_id: org, created_by: owner.id, unit_number: "X1", make: "Ford", model: "Transit", year: 2023, category: "commercial_van" }).throwOnError();
    const { error } = await admin.from("organizations").delete().eq("id", org);
    expect(error).toBeNull();
    expect((await admin.from("audit_logs").select("id").eq("organization_id", org)).data).toHaveLength(0);
  });
});
