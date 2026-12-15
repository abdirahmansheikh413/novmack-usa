import { createHash, randomBytes } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { addMember, admin, anon, makeOrg, makeUser } from "./helpers";

/**
 * Milestone 2 security: vehicles, drivers, assignments, mileage, documents, storage and invitations.
 * Every assertion runs as a real signed-in user; the service role only builds fixtures.
 */
type U = Awaited<ReturnType<typeof makeUser>>;
let ownerA: U, managerA: U, accountantA: U, driverA: U, otherDriverA: U, ownerB: U;
let orgA: string, orgB: string;
let truckA: string, trailerA: string, truckB: string;
let driverRowA: string, otherDriverRowA: string;

const vehicle = (org: string, by: string, unit: string) => ({
  organization_id: org,
  created_by: by,
  unit_number: unit,
  make: "Freightliner",
  model: "Cascadia",
  year: 2022,
  category: "semi_truck" as const,
  odometer_miles: 100_000,
});

async function invite(org: string, by: string, email: string, role: "manager" | "driver" | "accountant") {
  const token = randomBytes(32).toString("base64url");
  const hash = "\\x" + createHash("sha256").update(token).digest("hex");
  const { error } = await admin.from("organization_invitations").insert({ organization_id: org, invited_by: by, email, role, token_hash: hash });
  if (error) throw error;
  return token;
}

beforeAll(async () => {
  [ownerA, managerA, accountantA, driverA, otherDriverA, ownerB] = await Promise.all([
    makeUser({ name: "Owner A" }),
    makeUser({ name: "Manager A" }),
    makeUser({ name: "Accountant A" }),
    makeUser({ name: "Driver A" }),
    makeUser({ name: "Other Driver A" }),
    makeUser({ name: "Owner B" }),
  ]);
  orgA = await makeOrg(ownerA.client, "Alpha Freight");
  orgB = await makeOrg(ownerB.client, "Bravo Hauling");
  await addMember(orgA, managerA.id, "manager");
  await addMember(orgA, accountantA.id, "accountant");
  await addMember(orgA, driverA.id, "driver");
  await addMember(orgA, otherDriverA.id, "driver");

  const ins = async (c: U, row: ReturnType<typeof vehicle>) => {
    const { data, error } = await c.client.from("vehicles").insert(row).select("id").single();
    if (error) throw error;
    return data.id;
  };
  truckA = await ins(managerA, vehicle(orgA, managerA.id, "A-101"));
  trailerA = await ins(ownerA, { ...vehicle(orgA, ownerA.id, "A-T1"), category: "trailer" as never });
  truckB = await ins(ownerB, vehicle(orgB, ownerB.id, "B-201"));

  const { data: d1 } = await managerA.client.from("drivers").insert({ organization_id: orgA, full_name: "Driver A", user_id: driverA.id }).select("id").single();
  const { data: d2 } = await managerA.client.from("drivers").insert({ organization_id: orgA, full_name: "Other Driver A", user_id: otherDriverA.id }).select("id").single();
  driverRowA = d1!.id;
  otherDriverRowA = d2!.id;
  const { error } = await managerA.client.rpc("assign_vehicle", { p_vehicle: truckA, p_driver: driverRowA });
  if (error) throw error;
});

describe("vehicles", () => {
  it("are invisible across organizations", async () => {
    const { data } = await ownerA.client.from("vehicles").select("id");
    expect(data!.map((v) => v.id)).not.toContain(truckB);
    const { data: b } = await ownerB.client.from("vehicles").select("id").eq("id", truckA);
    expect(b).toEqual([]);
  });

  it("can't be created in another organization", async () => {
    const { error } = await ownerA.client.from("vehicles").insert(vehicle(orgB, ownerA.id, "SNEAK"));
    expect(error).not.toBeNull();
  });

  it("can't be changed by another organization", async () => {
    await ownerB.client.from("vehicles").update({ notes: "hacked" }).eq("id", truckA);
    const { data } = await admin.from("vehicles").select("notes").eq("id", truckA).single();
    expect(data!.notes).toBeNull();
  });

  it("accountants can read but not write", async () => {
    const { data } = await accountantA.client.from("vehicles").select("id");
    expect(data!.length).toBe(2);
    const { error } = await accountantA.client.from("vehicles").insert(vehicle(orgA, accountantA.id, "ACC-1"));
    expect(error).not.toBeNull();
    await accountantA.client.from("vehicles").update({ notes: "x" }).eq("id", truckA);
    const { data: v } = await admin.from("vehicles").select("notes").eq("id", truckA).single();
    expect(v!.notes).toBeNull();
  });

  it("drivers see only the vehicle assigned to them", async () => {
    const { data } = await driverA.client.from("vehicles").select("id");
    expect(data!.map((v) => v.id)).toEqual([truckA]);
    const { data: other } = await otherDriverA.client.from("vehicles").select("id");
    expect(other).toEqual([]);
  });

  it("drivers can't create or edit vehicles", async () => {
    const { error } = await driverA.client.from("vehicles").insert(vehicle(orgA, driverA.id, "DRV-1"));
    expect(error).not.toBeNull();
    await driverA.client.from("vehicles").update({ odometer_miles: 1 }).eq("id", truckA);
    const { data } = await admin.from("vehicles").select("odometer_miles").eq("id", truckA).single();
    expect(data!.odometer_miles).toBeGreaterThan(1);
  });

  it("rejects duplicate active unit numbers within an organization", async () => {
    const { error } = await ownerA.client.from("vehicles").insert(vehicle(orgA, ownerA.id, "a-101"));
    expect(error?.code).toBe("23505");
  });

  it("archiving sets archived_at and ends the open assignment", async () => {
    const { data: v } = await ownerA.client.from("vehicles").insert(vehicle(orgA, ownerA.id, "A-ARCH")).select("id").single();
    await ownerA.client.rpc("assign_vehicle", { p_vehicle: v!.id, p_driver: otherDriverRowA });
    await ownerA.client.from("vehicles").update({ status: "archived" }).eq("id", v!.id);
    const { data: row } = await admin.from("vehicles").select("archived_at").eq("id", v!.id).single();
    expect(row!.archived_at).not.toBeNull();
    const { data: open } = await admin.from("driver_assignments").select("id").eq("vehicle_id", v!.id).is("ends_at", null);
    expect(open).toEqual([]);
  });
});

describe("drivers and assignments", () => {
  it("drivers see only their own driver record", async () => {
    const { data } = await driverA.client.from("drivers").select("id");
    expect(data!.map((d) => d.id)).toEqual([driverRowA]);
  });

  it("accountants can't see the driver list", async () => {
    const { data } = await accountantA.client.from("drivers").select("id");
    expect(data).toEqual([]);
  });

  it("another organization can't assign our vehicles", async () => {
    const { error } = await ownerB.client.rpc("assign_vehicle", { p_vehicle: truckA, p_driver: driverRowA });
    expect(error).not.toBeNull();
  });

  it("can't assign a driver from another organization", async () => {
    const { data: foreign } = await ownerB.client.from("drivers").insert({ organization_id: orgB, full_name: "Bravo Driver" }).select("id").single();
    const { error } = await ownerA.client.rpc("assign_vehicle", { p_vehicle: trailerA, p_driver: foreign!.id });
    expect(error).not.toBeNull();
  });

  it("drivers can't assign vehicles", async () => {
    const { error } = await driverA.client.rpc("assign_vehicle", { p_vehicle: trailerA, p_driver: driverRowA });
    expect(error).not.toBeNull();
  });

  it("keeps one open assignment per vehicle and records history", async () => {
    await managerA.client.rpc("assign_vehicle", { p_vehicle: trailerA, p_driver: otherDriverRowA });
    await managerA.client.rpc("assign_vehicle", { p_vehicle: trailerA, p_driver: driverRowA });
    const { data } = await managerA.client.from("driver_assignments").select("driver_id, ends_at").eq("vehicle_id", trailerA).order("starts_at");
    expect(data!.length).toBe(2);
    expect(data!.filter((a) => !a.ends_at).map((a) => a.driver_id)).toEqual([driverRowA]);
  });
});

describe("mileage", () => {
  it("drivers can log mileage for their vehicle, which updates the odometer", async () => {
    const { error } = await driverA.client.from("mileage_logs").insert({ organization_id: orgA, vehicle_id: truckA, odometer_miles: 100_250, recorded_by: driverA.id });
    expect(error).toBeNull();
    const { data } = await admin.from("vehicles").select("odometer_miles").eq("id", truckA).single();
    expect(data!.odometer_miles).toBe(100_250);
  });

  it("drivers can't roll the odometer back", async () => {
    const { error } = await driverA.client.from("mileage_logs").insert({ organization_id: orgA, vehicle_id: truckA, odometer_miles: 50, recorded_by: driverA.id, note: "oops" });
    expect(error?.message).toMatch(/can't go below/);
  });

  it("managers can correct downward only with a note", async () => {
    const without = await managerA.client.from("mileage_logs").insert({ organization_id: orgA, vehicle_id: truckA, odometer_miles: 100_200, recorded_by: managerA.id });
    expect(without.error).not.toBeNull();
    const withNote = await managerA.client.from("mileage_logs").insert({ organization_id: orgA, vehicle_id: truckA, odometer_miles: 100_200, recorded_by: managerA.id, note: "Typo fix" });
    expect(withNote.error).toBeNull();
  });

  it("drivers can't log mileage for a vehicle that isn't theirs", async () => {
    const { error } = await otherDriverA.client.from("mileage_logs").insert({ organization_id: orgA, vehicle_id: truckA, odometer_miles: 200_000, recorded_by: otherDriverA.id });
    expect(error).not.toBeNull();
  });

  it("can't be recorded in someone else's name", async () => {
    const { error } = await managerA.client.from("mileage_logs").insert({ organization_id: orgA, vehicle_id: truckA, odometer_miles: 200_000, recorded_by: ownerA.id });
    expect(error).not.toBeNull();
  });
});

describe("documents and storage", () => {
  const doc = (org: string, vehicleId: string, by: string, extra: Record<string, unknown> = {}) => ({
    organization_id: org,
    vehicle_id: vehicleId,
    kind: "registration" as const,
    path: `${org}/vehicles/${vehicleId}/${crypto.randomUUID()}.pdf`,
    file_name: "reg.pdf",
    mime_type: "application/pdf",
    size_bytes: 1000,
    sha256: "a".repeat(64),
    uploaded_by: by,
    ...extra,
  });

  it("the documents bucket is private", async () => {
    const { data } = await admin.storage.getBucket("documents");
    expect(data!.public).toBe(false);
  });

  it("signed-in users can't read or write storage objects directly", async () => {
    const path = `${orgA}/vehicles/${truckA}/${crypto.randomUUID()}.pdf`;
    await admin.storage.from("documents").upload(path, new Blob(["%PDF-1.4 test"], { type: "application/pdf" }));
    const read = await ownerA.client.storage.from("documents").download(path);
    expect(read.data).toBeNull();
    const write = await ownerA.client.storage.from("documents").upload(`${orgA}/x.pdf`, new Blob(["%PDF-1.4"], { type: "application/pdf" }));
    expect(write.error).not.toBeNull();
    const signed = await anon().storage.from("documents").createSignedUrl(path, 60);
    expect(signed.data).toBeNull();
  });

  it("paths must start with the owning organization's id", async () => {
    const bad = doc(orgA, truckA, ownerA.id, { path: `${orgB}/vehicles/${truckA}/${crypto.randomUUID()}.pdf` });
    const { error } = await ownerA.client.from("documents").insert(bad);
    expect(error).not.toBeNull();
  });

  it("can't be attached to another organization's vehicle", async () => {
    const { error } = await ownerA.client.from("documents").insert(doc(orgA, truckB, ownerA.id));
    expect(error).not.toBeNull();
  });

  it("drivers see only files shared with them for their vehicle", async () => {
    const shared = doc(orgA, truckA, managerA.id, { driver_visible: true, file_name: "shared.pdf" });
    const hidden = doc(orgA, truckA, managerA.id, { file_name: "hidden.pdf" });
    const otherVehicle = doc(orgA, trailerA, managerA.id, { driver_visible: true, file_name: "trailer.pdf" });
    // trailerA is currently assigned to driverA (see assignments test), so use a fresh unassigned vehicle.
    const { data: v } = await managerA.client.from("vehicles").insert(vehicle(orgA, managerA.id, "A-DOC")).select("id").single();
    otherVehicle.vehicle_id = v!.id;
    otherVehicle.path = `${orgA}/vehicles/${v!.id}/${crypto.randomUUID()}.pdf`;
    for (const d of [shared, hidden, otherVehicle]) {
      const { error } = await managerA.client.from("documents").insert(d);
      expect(error).toBeNull();
    }
    const { data } = await driverA.client.from("documents").select("file_name");
    expect(data!.map((d) => d.file_name)).toEqual(["shared.pdf"]);
    const { data: b } = await ownerB.client.from("documents").select("id");
    expect(b).toEqual([]);
  });

  it("drivers and accountants can't add documents", async () => {
    expect((await driverA.client.from("documents").insert(doc(orgA, truckA, driverA.id))).error).not.toBeNull();
    expect((await accountantA.client.from("documents").insert(doc(orgA, truckA, accountantA.id))).error).not.toBeNull();
  });
});

describe("invitations", () => {
  it("preview shows only the organization, role, email and status", async () => {
    const u = `invitee-${Date.now()}@example.test`;
    const token = await invite(orgA, ownerA.id, u, "accountant");
    const { data } = await anon().rpc("invitation_preview", { p_token: token });
    expect(data).toEqual([{ organization_name: "Alpha Freight", role: "accountant", email: u, status: "open" }]);
    const { data: none } = await anon().rpc("invitation_preview", { p_token: "x".repeat(43) });
    expect(none).toEqual([]);
  });

  it("can't be accepted by a different email address", async () => {
    const token = await invite(orgA, ownerA.id, `someone-else-${Date.now()}@example.test`, "manager");
    const stranger = await makeUser();
    const { error } = await stranger.client.rpc("accept_invitation", { p_token: token });
    expect(error?.message).toMatch(/different email/);
  });

  it("accepting as a driver creates membership and links the driver record", async () => {
    const person = await makeUser({ name: "New Driver" });
    const { data: pre } = await managerA.client.from("drivers").insert({ organization_id: orgA, full_name: "New Driver", email: person.email }).select("id").single();
    const token = await invite(orgA, managerA.id, person.email, "driver");
    const { data, error } = await person.client.rpc("accept_invitation", { p_token: token });
    expect(error).toBeNull();
    expect(data).toBe(orgA);
    const { data: m } = await admin.from("organization_memberships").select("role").eq("user_id", person.id).single();
    expect(m!.role).toBe("driver");
    const { data: d } = await admin.from("drivers").select("user_id").eq("id", pre!.id).single();
    expect(d!.user_id).toBe(person.id);
    const again = await person.client.rpc("accept_invitation", { p_token: token });
    expect(again.error?.message).toMatch(/already been used/);
  });

  it("expired invitations can't be accepted", async () => {
    const person = await makeUser();
    const token = await invite(orgA, ownerA.id, person.email, "accountant");
    await admin.from("organization_invitations").update({ expires_at: new Date(Date.now() - 1000).toISOString() }).eq("email", person.email);
    const { error } = await person.client.rpc("accept_invitation", { p_token: token });
    expect(error?.message).toMatch(/expired/);
  });

  it("my_invitations lists only invitations for the caller's verified email", async () => {
    const person = await makeUser();
    await invite(orgB, ownerB.id, person.email, "manager");
    const { data } = await person.client.rpc("my_invitations");
    expect(data!.map((i) => i.organization_name)).toEqual(["Bravo Hauling"]);
    const { data: others } = await managerA.client.rpc("my_invitations");
    expect(others).toEqual([]);
    const { error } = await person.client.rpc("accept_my_invitation", { p_invitation: data![0].id });
    expect(error).toBeNull();
  });

  it("managers can invite drivers but not managers or accountants", async () => {
    const hash = () => "\\x" + randomBytes(32).toString("hex");
    const ok = await managerA.client.from("organization_invitations").insert({ organization_id: orgA, invited_by: managerA.id, email: `d-${Date.now()}@example.test`, role: "driver", token_hash: hash() });
    expect(ok.error).toBeNull();
    const no = await managerA.client.from("organization_invitations").insert({ organization_id: orgA, invited_by: managerA.id, email: `m-${Date.now()}@example.test`, role: "manager", token_hash: hash() });
    expect(no.error).not.toBeNull();
    const { data } = await managerA.client.from("organization_invitations").select("role");
    expect(new Set(data!.map((i) => i.role))).toEqual(new Set(["driver"]));
  });

  it("drivers and accountants can't create invitations", async () => {
    const hash = () => "\\x" + randomBytes(32).toString("hex");
    for (const u of [driverA, accountantA]) {
      const { error } = await u.client.from("organization_invitations").insert({ organization_id: orgA, invited_by: u.id, email: `x-${Date.now()}@example.test`, role: "driver", token_hash: hash() });
      expect(error).not.toBeNull();
    }
  });
});

describe("audit log", () => {
  it("records fleet changes and managers can read them", async () => {
    const { data } = await managerA.client.from("audit_logs").select("entity, action").eq("entity", "vehicles").eq("action", "insert");
    expect(data!.length).toBeGreaterThan(0);
    const { data: m } = await managerA.client.from("audit_logs").select("id").eq("entity", "organization_memberships");
    expect(m).toEqual([]);
    const { data: d } = await driverA.client.from("audit_logs").select("id");
    expect(d).toEqual([]);
  });

  it("profile emails can't be edited by the user", async () => {
    const { error } = await driverA.client.from("profiles").update({ email: "spoof@example.test" }).eq("id", driverA.id);
    expect(error).not.toBeNull();
  });
});
