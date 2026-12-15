import { beforeAll, describe, expect, it } from "vitest";
import { addMember, admin, makeOrg, makeUser } from "./helpers";

/**
 * Milestone 3: repair workflow, approvals, activity, vendors and maintenance.
 * Every assertion runs as a real signed-in user; the service role only builds fixtures.
 */
type U = Awaited<ReturnType<typeof makeUser>>;
let owner: U, manager: U, accountant: U, driver: U, otherDriver: U, ownerB: U;
let org: string, orgB: string, truck: string, truck2: string, truckB: string;

const vehicle = (o: string, by: string, unit: string) => ({
  organization_id: o,
  created_by: by,
  unit_number: unit,
  make: "Volvo",
  model: "VNL",
  year: 2021,
  category: "semi_truck" as const,
  odometer_miles: 200_000,
});

async function report(u: U, v: string, priority: "low" | "normal" | "high" | "critical" = "normal", title = "Air leak at rear brake") {
  return u.client.rpc("report_repair", { p_vehicle: v, p_title: title, p_description: "Hissing near the rear axle when parked.", p_priority: priority });
}
async function reported(u: U, v: string, priority?: "low" | "normal" | "high" | "critical") {
  const { data, error } = await report(u, v, priority);
  if (error) throw error;
  return data!;
}
const move = (u: U, id: string, status: string) => u.client.from("repair_requests").update({ status: status as never }).eq("id", id).select("status");
const approve = (u: U, id: string, decision: "approved" | "rejected", note?: string, cents?: number) =>
  u.client.from("repair_approvals").insert({ organization_id: org, repair_request_id: id, approver_id: u.id, decision, note: note ?? null, approved_amount_cents: cents ?? null });
const vehicleStatus = async (id: string) => (await admin.from("vehicles").select("status").eq("id", id).single()).data!.status;

async function toApproved(id: string) {
  for (const s of ["under_review", "awaiting_approval"]) {
    const { error } = await move(manager, id, s);
    if (error) throw error;
  }
  const { error } = await approve(manager, id, "approved", undefined, 120_000);
  if (error) throw error;
}

beforeAll(async () => {
  [owner, manager, accountant, driver, otherDriver, ownerB] = await Promise.all([
    makeUser({ name: "Owner R" }),
    makeUser({ name: "Manager R" }),
    makeUser({ name: "Accountant R" }),
    makeUser({ name: "Driver R" }),
    makeUser({ name: "Other Driver R" }),
    makeUser({ name: "Owner RB" }),
  ]);
  org = await makeOrg(owner.client, "Repair Test Freight");
  orgB = await makeOrg(ownerB.client, "Other Repair Co");
  await addMember(org, manager.id, "manager");
  await addMember(org, accountant.id, "accountant");
  await addMember(org, driver.id, "driver");
  await addMember(org, otherDriver.id, "driver");
  const ins = async (u: U, row: ReturnType<typeof vehicle>) => (await u.client.from("vehicles").insert(row).select("id").single()).data!.id;
  truck = await ins(owner, vehicle(org, owner.id, "R-1"));
  truck2 = await ins(owner, vehicle(org, owner.id, "R-2"));
  truckB = await ins(ownerB, vehicle(orgB, ownerB.id, "RB-1"));
  const { data: d } = await manager.client.from("drivers").insert({ organization_id: org, full_name: "Driver R", user_id: driver.id }).select("id").single();
  await manager.client.from("drivers").insert({ organization_id: org, full_name: "Other Driver R", user_id: otherDriver.id });
  const { error } = await manager.client.rpc("assign_vehicle", { p_vehicle: truck, p_driver: d!.id });
  if (error) throw error;
});

describe("reporting a problem", () => {
  it("a driver can report on their assigned vehicle and gets a numbered request", async () => {
    const id = await reported(driver, truck, "high");
    const { data } = await admin.from("repair_requests").select("number, status, reported_by_user, reported_by_driver, priority").eq("id", id).single();
    expect(data!.status).toBe("reported");
    expect(data!.number).toBeGreaterThanOrEqual(1001);
    expect(data!.reported_by_user).toBe(driver.id);
    expect(data!.reported_by_driver).not.toBeNull();
    expect(data!.priority).toBe("high");
  });

  it("numbers are sequential within an organization", async () => {
    const a = await reported(manager, truck2);
    const b = await reported(manager, truck2);
    const { data } = await admin.from("repair_requests").select("id, number").in("id", [a, b]);
    const n = Object.fromEntries(data!.map((r) => [r.id, r.number]));
    expect(n[b]).toBe(n[a] + 1);
  });

  it("a driver can't report on a vehicle they aren't assigned to", async () => {
    const { error } = await report(driver, truck2);
    expect(error).not.toBeNull();
    const other = await report(otherDriver, truck);
    expect(other.error).not.toBeNull();
  });

  it("nobody can report on another organization's vehicle", async () => {
    expect((await report(owner, truckB)).error).not.toBeNull();
    expect((await report(driver, truckB)).error).not.toBeNull();
  });

  it("accountants can't report", async () => {
    expect((await report(accountant, truck)).error).not.toBeNull();
  });

  it("there is no direct insert path, even for owners", async () => {
    const { error } = await owner.client.from("repair_requests").insert({
      organization_id: org,
      vehicle_id: truck,
      reported_by_user: owner.id,
      title: "Direct insert",
      description: "Should be refused",
    } as never);
    expect(error).not.toBeNull();
  });

  it("validates title and description lengths", async () => {
    const { error } = await driver.client.rpc("report_repair", { p_vehicle: truck, p_title: "x", p_description: "", p_priority: "normal" });
    expect(error).not.toBeNull();
  });
});

describe("what drivers can see", () => {
  it("drivers see only their own reports, without costs, through my_repair_requests", async () => {
    const mine = await reported(driver, truck);
    await manager.client.from("repair_requests").update({ estimated_cost_cents: 55_000 }).eq("id", mine);
    const { data } = await driver.client.rpc("my_repair_requests");
    const row = data!.find((r) => r.id === mine)!;
    expect(row).toBeDefined();
    expect(row).not.toHaveProperty("estimated_cost_cents");
    expect(row.timeline).toEqual([expect.objectContaining({ status: "reported" })]);
    const other = await otherDriver.client.rpc("my_repair_requests");
    expect(other.data!.map((r) => r.id)).not.toContain(mine);
  });

  it("drivers can't read repair tables directly", async () => {
    const { data: r } = await driver.client.from("repair_requests").select("id");
    expect(r).toEqual([]);
    const { data: a } = await driver.client.from("repair_activity").select("id");
    expect(a).toEqual([]);
    const { data: v } = await driver.client.from("vendors").select("id");
    expect(v).toEqual([]);
  });

  it("a driver can withdraw a report only before review starts", async () => {
    const early = await reported(driver, truck);
    expect((await driver.client.rpc("cancel_my_repair", { p_repair: early })).error).toBeNull();
    const late = await reported(driver, truck);
    await move(manager, late, "under_review");
    expect((await driver.client.rpc("cancel_my_repair", { p_repair: late })).error).not.toBeNull();
    // and never someone else's
    const managers = await reported(manager, truck);
    expect((await driver.client.rpc("cancel_my_repair", { p_repair: managers })).error).not.toBeNull();
  });

  it("drivers can't change status, cost or vendor", async () => {
    const id = await reported(driver, truck);
    const { data } = await driver.client.from("repair_requests").update({ status: "completed", actual_cost_cents: 1 } as never).eq("id", id).select("id");
    expect(data ?? []).toEqual([]);
    expect((await admin.from("repair_requests").select("status").eq("id", id).single()).data!.status).toBe("reported");
  });
});

describe("workflow", () => {
  it("follows reported → review → approval → approved → in progress → completed and logs each step", async () => {
    const id = await reported(driver, truck);
    await toApproved(id);
    expect((await move(manager, id, "in_progress")).error).toBeNull();
    expect(await vehicleStatus(truck)).toBe("under_repair");
    expect((await move(manager, id, "completed")).error).toBeNull();
    expect(await vehicleStatus(truck)).toBe("active");

    const { data: r } = await admin.from("repair_requests").select("status, completed_at").eq("id", id).single();
    expect(r!.status).toBe("completed");
    expect(r!.completed_at).not.toBeNull();
    const { data: acts } = await manager.client.from("repair_activity").select("event, to_status").eq("repair_request_id", id).order("at");
    expect(acts!.map((a) => a.to_status ?? a.event)).toEqual(["reported", "under_review", "awaiting_approval", "approval", "approved", "in_progress", "completed"].filter(Boolean).map((s) => s));
    const { data: tl } = await driver.client.rpc("my_repair_requests");
    expect((tl!.find((x) => x.id === id)!.timeline as { status: string }[]).map((t) => t.status)).toEqual(["reported", "under_review", "awaiting_approval", "approved", "in_progress", "completed"]);
  });

  it("refuses skipped steps", async () => {
    const id = await reported(manager, truck2);
    expect((await move(manager, id, "in_progress")).error).not.toBeNull();
    expect((await move(manager, id, "completed")).error).not.toBeNull();
    expect((await move(manager, id, "approved")).error).not.toBeNull();
  });

  it("can't be marked approved without an approval record", async () => {
    const id = await reported(manager, truck2);
    await move(manager, id, "under_review");
    await move(manager, id, "awaiting_approval");
    const { error } = await move(manager, id, "approved");
    expect(error).not.toBeNull();
  });

  it("a rejection needs a note and sends the repair back to review", async () => {
    const id = await reported(manager, truck2);
    await move(manager, id, "under_review");
    await move(manager, id, "awaiting_approval");
    expect((await approve(manager, id, "rejected")).error).not.toBeNull();
    expect((await approve(manager, id, "rejected", "Get a second quote")).error).toBeNull();
    expect((await admin.from("repair_requests").select("status").eq("id", id).single()).data!.status).toBe("under_review");
  });

  it("approvals are only accepted while awaiting approval", async () => {
    const id = await reported(manager, truck2);
    expect((await approve(manager, id, "approved")).error).not.toBeNull();
  });

  it("approvals must be recorded as the signed-in user, and accountants can't approve", async () => {
    const id = await reported(manager, truck2);
    await move(manager, id, "under_review");
    await move(manager, id, "awaiting_approval");
    const spoof = await manager.client.from("repair_approvals").insert({ organization_id: org, repair_request_id: id, approver_id: owner.id, decision: "approved" });
    expect(spoof.error).not.toBeNull();
    expect((await approve(accountant, id, "approved")).error).not.toBeNull();
  });

  it("closed repairs are read-only except the final cost on completed ones", async () => {
    const id = await reported(manager, truck2);
    await toApproved(id);
    await move(manager, id, "in_progress");
    await move(manager, id, "completed");
    expect((await move(manager, id, "in_progress")).error).not.toBeNull();
    const title = await manager.client.from("repair_requests").update({ title: "Changed" }).eq("id", id).select("id");
    expect(title.error).not.toBeNull();
    const cost = await manager.client.from("repair_requests").update({ actual_cost_cents: 123_456 }).eq("id", id).select("actual_cost_cents");
    expect(cost.error).toBeNull();
    expect(cost.data![0].actual_cost_cents).toBe(123_456);
  });

  it("a vehicle stays under repair while another repair on it is in progress", async () => {
    const a = await reported(manager, truck2);
    const b = await reported(manager, truck2);
    for (const id of [a, b]) {
      await toApproved(id);
      await move(manager, id, "in_progress");
    }
    await move(manager, a, "completed");
    expect(await vehicleStatus(truck2)).toBe("under_repair");
    await move(manager, b, "cancelled");
    expect(await vehicleStatus(truck2)).toBe("active");
  });

  it("cancelling is allowed from any open status and sets cancelled_at", async () => {
    const id = await reported(manager, truck2);
    await move(manager, id, "under_review");
    expect((await move(manager, id, "cancelled")).error).toBeNull();
    expect((await admin.from("repair_requests").select("cancelled_at").eq("id", id).single()).data!.cancelled_at).not.toBeNull();
  });

  it("costs can't be negative", async () => {
    const id = await reported(manager, truck2);
    const { error } = await manager.client.from("repair_requests").update({ estimated_cost_cents: -5 }).eq("id", id);
    expect(error).not.toBeNull();
  });

  it("vendor and estimate changes are written to the timeline", async () => {
    const { data: shop } = await manager.client.from("vendors").insert({ organization_id: org, name: `Timeline Shop ${Date.now()}` }).select("id").single();
    const id = await reported(manager, truck2);
    await manager.client.from("repair_requests").update({ vendor_id: shop!.id, estimated_cost_cents: 90_000 }).eq("id", id);
    const { data } = await manager.client.from("repair_activity").select("event").eq("repair_request_id", id);
    expect(data!.map((a) => a.event)).toEqual(expect.arrayContaining(["vendor", "estimate"]));
  });
});

describe("activity and comments", () => {
  it("office roles can comment; activity can't be forged or edited", async () => {
    const id = await reported(driver, truck);
    expect((await manager.client.from("repair_activity").insert({ organization_id: org, repair_request_id: id, actor_id: manager.id, event: "comment", data: { text: "Booked at the shop" } })).error).toBeNull();
    const forged = await manager.client.from("repair_activity").insert({ organization_id: org, repair_request_id: id, actor_id: manager.id, event: "status", to_status: "completed" });
    expect(forged.error).not.toBeNull();
    const asOther = await manager.client.from("repair_activity").insert({ organization_id: org, repair_request_id: id, actor_id: owner.id, event: "comment", data: { text: "Spoofed" } });
    expect(asOther.error).not.toBeNull();
    const byDriver = await driver.client.from("repair_activity").insert({ organization_id: org, repair_request_id: id, actor_id: driver.id, event: "comment", data: { text: "hi" } });
    expect(byDriver.error).not.toBeNull();
    const { data: edited } = await manager.client.from("repair_activity").update({ data: { text: "changed" } }).eq("repair_request_id", id).select("id");
    expect(edited ?? []).toEqual([]);
  });

  it("other organizations see none of it", async () => {
    const id = await reported(manager, truck);
    const { data } = await ownerB.client.from("repair_requests").select("id").eq("id", id);
    expect(data).toEqual([]);
    const { data: acts } = await ownerB.client.from("repair_activity").select("id").eq("repair_request_id", id);
    expect(acts).toEqual([]);
    const { data: upd } = await ownerB.client.from("repair_requests").update({ status: "under_review" }).eq("id", id).select("id");
    expect(upd ?? []).toEqual([]);
  });
});

describe("repair photos", () => {
  const photo = (u: U, repairId: string, vehicleId: string) =>
    u.client.from("documents").insert({
      organization_id: org,
      vehicle_id: vehicleId,
      repair_request_id: repairId,
      kind: "repair_photo",
      path: `${org}/repairs/${repairId}/${crypto.randomUUID()}.jpg`,
      file_name: "leak.jpg",
      mime_type: "image/jpeg",
      size_bytes: 1234,
      sha256: "a".repeat(64),
      uploaded_by: u.id,
    });

  it("a driver can attach photos to their own report, which appear on its timeline", async () => {
    const id = await reported(driver, truck);
    expect((await photo(driver, id, truck)).error).toBeNull();
    const { data } = await manager.client.from("repair_activity").select("event").eq("repair_request_id", id);
    expect(data!.map((a) => a.event)).toContain("photo");
  });

  it("a driver can't attach photos to someone else's repair or upload other documents", async () => {
    const id = await reported(manager, truck);
    expect((await photo(driver, id, truck)).error?.code).toBe("42501");
    const own = await reported(driver, truck);
    const other = await driver.client.from("documents").insert({
      organization_id: org,
      vehicle_id: truck,
      repair_request_id: own,
      kind: "registration",
      path: `${org}/x/${crypto.randomUUID()}.pdf`,
      file_name: "r.pdf",
      mime_type: "application/pdf",
      size_bytes: 10,
      sha256: "b".repeat(64),
      uploaded_by: driver.id,
    });
    expect(other.error?.code).toBe("42501");
  });
});

describe("vendors", () => {
  it("managers manage shops; accountants read; drivers and other orgs see nothing", async () => {
    const name = `Hwy 10 Diesel ${Date.now()}`;
    const { data, error } = await manager.client.from("vendors").insert({ organization_id: org, name, phone: "555-0100" }).select("id").single();
    expect(error).toBeNull();
    expect((await accountant.client.from("vendors").select("id").eq("id", data!.id)).data).toHaveLength(1);
    expect((await accountant.client.from("vendors").insert({ organization_id: org, name: "Nope" })).error).not.toBeNull();
    expect((await ownerB.client.from("vendors").select("id").eq("id", data!.id)).data).toEqual([]);
    const dup = await manager.client.from("vendors").insert({ organization_id: org, name: name.toUpperCase() });
    expect(dup.error?.code).toBe("23505");
  });

  it("a repair can't use another organization's shop", async () => {
    const { data: shopB } = await ownerB.client.from("vendors").insert({ organization_id: orgB, name: `B Shop ${Date.now()}` }).select("id").single();
    const id = await reported(manager, truck2);
    const { error } = await manager.client.from("repair_requests").update({ vendor_id: shopB!.id }).eq("id", id);
    expect(error).not.toBeNull();
  });
});

describe("maintenance", () => {
  let schedule: string;

  it("computes next due mileage and date from the interval", async () => {
    const { data, error } = await manager.client
      .from("maintenance_schedules")
      .insert({ organization_id: org, vehicle_id: truck, category: "oil_change", interval_miles: 15_000, interval_days: 90, last_done_miles: 195_000, last_done_on: "2026-10-01", created_by: manager.id })
      .select("id, next_due_miles, next_due_on")
      .single();
    expect(error).toBeNull();
    expect(data!.next_due_miles).toBe(210_000);
    expect(data!.next_due_on).toBe("2026-12-30");
    schedule = data!.id;
  });

  it("requires at least one interval, a base for each, and a label for custom", async () => {
    const base = { organization_id: org, vehicle_id: truck, created_by: manager.id };
    expect((await manager.client.from("maintenance_schedules").insert({ ...base, category: "tires" })).error).not.toBeNull();
    expect((await manager.client.from("maintenance_schedules").insert({ ...base, category: "tires", interval_miles: 50_000 })).error).not.toBeNull();
    expect((await manager.client.from("maintenance_schedules").insert({ ...base, category: "custom", interval_days: 30, last_done_on: "2026-12-01" })).error).not.toBeNull();
  });

  it("recording service moves the schedule forward and logs higher mileage", async () => {
    const { error } = await manager.client.from("maintenance_records").insert({
      organization_id: org,
      vehicle_id: truck,
      schedule_id: schedule,
      category: "oil_change",
      performed_on: "2026-12-10",
      odometer_miles: 209_500,
      cost_cents: 32_500,
      recorded_by: manager.id,
    });
    expect(error).toBeNull();
    const { data: s } = await admin.from("maintenance_schedules").select("next_due_miles, next_due_on").eq("id", schedule).single();
    expect(s!.next_due_miles).toBe(224_500);
    expect(s!.next_due_on).toBe("2027-03-10");
    const { data: v } = await admin.from("vehicles").select("odometer_miles").eq("id", truck).single();
    expect(v!.odometer_miles).toBe(209_500);
  });

  it("drivers can read schedules for their vehicles only, and can't write", async () => {
    const { data } = await driver.client.from("maintenance_schedules").select("id, vehicle_id");
    expect(data!.every((s) => s.vehicle_id === truck)).toBe(true);
    expect(data!.map((s) => s.id)).toContain(schedule);
    const w = await driver.client.from("maintenance_schedules").insert({ organization_id: org, vehicle_id: truck, category: "inspection", interval_days: 365, last_done_on: "2026-01-01", created_by: driver.id });
    expect(w.error).not.toBeNull();
    const rec = await driver.client.from("maintenance_records").insert({ organization_id: org, vehicle_id: truck, category: "inspection", performed_on: "2026-12-01", recorded_by: driver.id });
    expect(rec.error).not.toBeNull();
  });

  it("accountants read; other organizations see nothing", async () => {
    expect((await accountant.client.from("maintenance_schedules").select("id").eq("id", schedule)).data).toHaveLength(1);
    expect((await ownerB.client.from("maintenance_schedules").select("id").eq("id", schedule)).data).toEqual([]);
    expect((await ownerB.client.from("maintenance_records").select("id").eq("vehicle_id", truck)).data).toEqual([]);
  });

  it("a record can't point at another vehicle's schedule", async () => {
    const { error } = await manager.client.from("maintenance_records").insert({ organization_id: org, vehicle_id: truck2, schedule_id: schedule, category: "oil_change", performed_on: "2026-12-11", recorded_by: manager.id });
    expect(error).not.toBeNull();
  });
});

describe("audit", () => {
  it("managers see repair and maintenance changes in the activity feed", async () => {
    const { data } = await manager.client.from("audit_logs").select("entity").eq("organization_id", org).in("entity", ["repair_requests", "maintenance_records", "vendors"]);
    const entities = new Set(data!.map((r) => r.entity));
    expect(entities).toEqual(new Set(["repair_requests", "maintenance_records", "vendors"]));
  });
});
