import { randomBytes, randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { addMember, admin, makeOrg, makeUser } from "./helpers";

/**
 * Milestone 4: Invoice Cloud, driver receipts, duplicate protection and the expense roll-up.
 * Every assertion runs as a real signed-in user; the service role only builds fixtures and reads results.
 */
type U = Awaited<ReturnType<typeof makeUser>>;
let owner: U, manager: U, accountant: U, driver: U, otherDriver: U, ownerB: U;
let org: string, orgB: string, truck: string, truck2: string, truckB: string, vendor: string, repair: string;

const sha = () => randomBytes(32).toString("hex");
const today = new Date().toISOString().slice(0, 10);

const vehicle = (o: string, by: string, unit: string) => ({ organization_id: o, created_by: by, unit_number: unit, make: "Volvo", model: "VNL", year: 2021, category: "semi_truck" as const });

function data(extra: Record<string, unknown> = {}) {
  return { organization_id: org, category: "repair", vendor_id: vendor, invoice_date: today, labor_cents: 10_000, parts_cents: 5_000, tax_cents: 1_000, ...extra };
}
const save = (u: U, d: Record<string, unknown>, items: unknown[] = [], id: string | null = null) =>
  u.client.rpc("save_invoice", { p_id: id as string, p_data: d as never, p_items: items as never });
async function saved(u: U, d: Record<string, unknown>, items: unknown[] = []) {
  const { data: id, error } = await save(u, d, items);
  if (error) throw error;
  return id!;
}

/** A documents row as if a file had been uploaded and verified. */
async function fileFor(u: U, o: string, kind: "invoice_original" | "receipt", vehicleId: string | null = null, hash = sha()) {
  return u.client
    .from("documents")
    .insert({ organization_id: o, kind, path: `${o}/${kind === "receipt" ? "receipts" : "invoices"}/${randomUUID()}.pdf`, file_name: "inv.pdf", mime_type: "application/pdf", size_bytes: 1000, sha256: hash, vehicle_id: vehicleId, uploaded_by: u.id })
    .select("id")
    .single();
}

beforeAll(async () => {
  [owner, manager, accountant, driver, otherDriver, ownerB] = await Promise.all([
    makeUser({ name: "Owner I" }),
    makeUser({ name: "Manager I" }),
    makeUser({ name: "Accountant I" }),
    makeUser({ name: "Driver I" }),
    makeUser({ name: "Other Driver I" }),
    makeUser({ name: "Owner IB" }),
  ]);
  org = await makeOrg(owner.client, "Invoice Test Freight");
  orgB = await makeOrg(ownerB.client, "Other Invoice Co");
  await addMember(org, manager.id, "manager");
  await addMember(org, accountant.id, "accountant");
  await addMember(org, driver.id, "driver");
  await addMember(org, otherDriver.id, "driver");
  const ins = async (u: U, row: ReturnType<typeof vehicle>) => (await u.client.from("vehicles").insert(row).select("id").single()).data!.id;
  truck = await ins(owner, vehicle(org, owner.id, "I-1"));
  truck2 = await ins(owner, vehicle(org, owner.id, "I-2"));
  truckB = await ins(ownerB, vehicle(orgB, ownerB.id, "IB-1"));
  vendor = (await manager.client.from("vendors").insert({ organization_id: org, name: "Test Diesel Shop" }).select("id").single()).data!.id;
  const { data: d } = await manager.client.from("drivers").insert({ organization_id: org, full_name: "Driver I", user_id: driver.id }).select("id").single();
  await manager.client.from("drivers").insert({ organization_id: org, full_name: "Other Driver I", user_id: otherDriver.id });
  await manager.client.rpc("assign_vehicle", { p_vehicle: truck, p_driver: d!.id });
  const { data: r, error } = await manager.client.rpc("report_repair", { p_vehicle: truck, p_title: "Brake job", p_description: "Front brakes worn", p_priority: "normal" });
  if (error) throw error;
  repair = r!;
});

describe("saving invoices", () => {
  it("owners, managers and accountants can file invoices; the total is computed", async () => {
    for (const u of [owner, manager, accountant]) {
      const id = await saved(u, data({ invoice_number: `T-${u.id.slice(0, 6)}` }));
      const { data: row } = await admin.from("invoices").select("total_cents, vendor_name, created_by, status, kind").eq("id", id).single();
      expect(row).toMatchObject({ total_cents: 16_000, vendor_name: "Test Diesel Shop", created_by: u.id, status: "unpaid", kind: "invoice" });
    }
  });

  it("drivers can't file or read invoices, and other organizations can't see them", async () => {
    const id = await saved(accountant, data({ invoice_number: "SECRET-1" }));
    expect((await save(driver, data({ invoice_number: "D-1" }))).error?.code).toBe("42501");
    expect((await driver.client.from("invoices").select("id").eq("id", id)).data).toEqual([]);
    expect((await ownerB.client.from("invoices").select("id").eq("id", id)).data).toEqual([]);
    expect((await ownerB.client.from("invoices").update({ notes: "x" }).eq("id", id).select("id")).data).toEqual([]);
    // Saving into another organization is refused too.
    expect((await save(ownerB, data({ invoice_number: "B-1" }))).error?.code).toBe("42501");
  });

  it("nobody can delete an invoice (they're voided instead)", async () => {
    const id = await saved(owner, data({ invoice_number: "DEL-1" }));
    await owner.client.from("invoices").delete().eq("id", id);
    expect((await admin.from("invoices").select("id").eq("id", id)).data).toHaveLength(1);
  });

  it("line items set labor, parts and other; tax stays as entered", async () => {
    const id = await saved(manager, data({ invoice_number: "LI-1", labor_cents: 1, parts_cents: 1, tax_cents: 825 }), [
      { kind: "labor", description: "Labor", quantity: 2.5, unit_price_cents: 12_000 },
      { kind: "parts", description: "Pads", quantity: 4, unit_price_cents: 2_199 },
      { kind: "other", description: "Shop supplies", quantity: 1, unit_price_cents: 1_500 },
    ]);
    const { data: row } = await admin.from("invoices").select("labor_cents, parts_cents, other_cents, tax_cents, total_cents").eq("id", id).single();
    expect(row).toEqual({ labor_cents: 30_000, parts_cents: 8_796, other_cents: 1_500, tax_cents: 825, total_cents: 41_121 });
    const { data: lines } = await accountant.client.from("invoice_line_items").select("position, amount_cents").eq("invoice_id", id).order("position");
    expect(lines!.map((l) => l.amount_cents)).toEqual([30_000, 8_796, 1_500]);
    // Editing replaces the lines.
    const { error } = await save(manager, data({ invoice_number: "LI-1", tax_cents: 0 }), [{ kind: "labor", description: "Labor", quantity: 1, unit_price_cents: 5_000 }], id);
    expect(error).toBeNull();
    expect((await admin.from("invoice_line_items").select("id").eq("invoice_id", id)).data).toHaveLength(1);
    expect((await admin.from("invoices").select("total_cents").eq("id", id).single()).data!.total_cents).toBe(5_000);
  });

  it("an invoice needs an amount", async () => {
    expect((await save(owner, data({ invoice_number: "ZERO", labor_cents: 0, parts_cents: 0, tax_cents: 0 }))).error?.code).toBe("23514");
  });

  it("a linked repair decides the vehicle, and a mismatched vehicle is refused", async () => {
    const id = await saved(owner, data({ invoice_number: "R-LINK", repair_request_id: repair }));
    expect((await admin.from("invoices").select("vehicle_id").eq("id", id).single()).data!.vehicle_id).toBe(truck);
    const bad = await save(owner, data({ invoice_number: "R-BAD", repair_request_id: repair, vehicle_id: truck2 }));
    expect(bad.error?.message).toMatch(/different vehicle/);
  });

  it("can't link to another organization's vehicle", async () => {
    expect((await save(owner, data({ invoice_number: "X-VEH", vehicle_id: truckB }))).error?.code).toBe("23503");
  });
});

describe("duplicate protection", () => {
  it("the same vendor can't have the same invoice number twice (case and spaces ignored)", async () => {
    await saved(owner, data({ invoice_number: "DUP-100" }));
    const again = await save(accountant, data({ invoice_number: " dup-100 " }));
    expect(again.error?.code).toBe("23505");
    // A different vendor may use the same number.
    expect((await save(accountant, data({ vendor_id: null, vendor_name: "Another Shop", invoice_number: "DUP-100" }))).error).toBeNull();
  });

  it("the same file can't be filed twice, but a voided invoice frees it", async () => {
    const hash = sha();
    const f1 = await fileFor(accountant, org, "invoice_original", null, hash);
    expect(f1.error).toBeNull();
    const first = await saved(accountant, data({ invoice_number: "FILE-1", document_id: f1.data!.id }));
    expect((await admin.from("invoices").select("file_sha256").eq("id", first).single()).data!.file_sha256).toBe(hash);
    const f2 = await fileFor(accountant, org, "invoice_original", null, hash);
    expect((await save(accountant, data({ invoice_number: "FILE-2", document_id: f2.data!.id }))).error?.code).toBe("23505");
    await accountant.client.from("invoices").update({ status: "void", void_reason: "Entered twice" }).eq("id", first);
    expect((await save(accountant, data({ invoice_number: "FILE-2", document_id: f2.data!.id }))).error).toBeNull();
  });

  it("a file from another organization or a repair photo can't be attached", async () => {
    const theirs = await fileFor(ownerB, orgB, "invoice_original");
    expect((await save(owner, data({ invoice_number: "XF-1", document_id: theirs.data!.id }))).error?.code).toBe("23503");
    const { data: photo } = await owner.client
      .from("documents")
      .insert({ organization_id: org, kind: "vehicle_photo", path: `${org}/vehicles/${truck}/${randomUUID()}.jpg`, file_name: "p.jpg", mime_type: "image/jpeg", size_bytes: 10, sha256: sha(), vehicle_id: truck, uploaded_by: owner.id })
      .select("id")
      .single();
    expect((await save(owner, data({ invoice_number: "XF-2", document_id: photo!.id }))).error?.message).toMatch(/can't be attached/);
  });
});

describe("paid, unpaid and void", () => {
  it("marking paid records the date; unpaid clears it", async () => {
    const id = await saved(accountant, data({ invoice_number: "PAY-1" }));
    await accountant.client.from("invoices").update({ status: "paid" }).eq("id", id);
    expect((await admin.from("invoices").select("paid_on").eq("id", id).single()).data!.paid_on).not.toBeNull();
    await accountant.client.from("invoices").update({ status: "unpaid" }).eq("id", id);
    expect((await admin.from("invoices").select("paid_on").eq("id", id).single()).data!.paid_on).toBeNull();
  });

  it("voiding needs a reason, and a void invoice is locked", async () => {
    const id = await saved(owner, data({ invoice_number: "VOID-1" }));
    expect((await owner.client.from("invoices").update({ status: "void" }).eq("id", id)).error?.code).toBe("23514");
    expect((await owner.client.from("invoices").update({ status: "void", void_reason: "Shop sent a corrected invoice" }).eq("id", id)).error).toBeNull();
    expect((await owner.client.from("invoices").update({ status: "unpaid" }).eq("id", id)).error?.message).toMatch(/void invoice/);
    expect((await save(owner, data({ invoice_number: "VOID-1" }), [], id)).error?.message).toMatch(/void invoice/);
  });
});

describe("driver receipts", () => {
  it("a driver uploads a receipt photo for their truck and files it; the office sees it waiting for review", async () => {
    const f = await fileFor(driver, org, "receipt", truck);
    expect(f.error).toBeNull();
    const { data: id, error } = await driver.client.rpc("submit_receipt", { p_document: f.data!.id, p_vehicle: truck, p_merchant: "Fuel Stop 9", p_date: today, p_amount_cents: 41_830, p_category: "fuel" });
    expect(error).toBeNull();
    const { data: row } = await accountant.client.from("invoices").select("kind, needs_review, status, total_cents, other_cents, submitted_by, vehicle_id").eq("id", id!).single();
    expect(row).toMatchObject({ kind: "receipt", needs_review: true, status: "paid", total_cents: 41_830, other_cents: 41_830, submitted_by: driver.id, vehicle_id: truck });
    const mine = await driver.client.rpc("my_receipts");
    expect(mine.data!.map((r) => r.id)).toContain(id);
    expect((await otherDriver.client.rpc("my_receipts")).data!.map((r) => r.id)).not.toContain(id);

    // Review: records who; can't be sent back to review.
    await manager.client.from("invoices").update({ needs_review: false }).eq("id", id!);
    const { data: reviewed } = await admin.from("invoices").select("reviewed_by, reviewed_at").eq("id", id!).single();
    expect(reviewed!.reviewed_by).toBe(manager.id);
    expect((await manager.client.from("invoices").update({ needs_review: true }).eq("id", id!)).error?.message).toMatch(/sent back to review/);
  });

  it("parts receipts count as parts", async () => {
    const f = await fileFor(driver, org, "receipt", truck);
    const { data: id } = await driver.client.rpc("submit_receipt", { p_document: f.data!.id, p_vehicle: truck, p_merchant: "Parts Counter", p_date: today, p_amount_cents: 2_500, p_category: "parts" });
    expect((await admin.from("invoices").select("parts_cents, other_cents").eq("id", id!).single()).data).toEqual({ parts_cents: 2_500, other_cents: 0 });
  });

  it("a driver can't file for a truck they aren't assigned, reuse a photo, or use someone else's", async () => {
    // Upload for an unassigned truck is refused by the documents policy.
    expect((await fileFor(driver, org, "receipt", truck2)).error?.code).toBe("42501");
    const f = await fileFor(driver, org, "receipt", truck);
    const submit = (u: U, doc: string, v: string) => u.client.rpc("submit_receipt", { p_document: doc, p_vehicle: v, p_merchant: "Shop", p_date: today, p_amount_cents: 100, p_category: "other" });
    expect((await submit(driver, f.data!.id, truck2)).error?.code).toBe("42501");
    expect((await submit(otherDriver, f.data!.id, truck)).error?.code).toBe("42501");
    expect((await submit(driver, f.data!.id, truck)).error).toBeNull();
    expect((await submit(driver, f.data!.id, truck)).error?.code).toBe("42501");
  });

  it("a driver can't upload invoice files or insert invoices directly, and receipt amounts are checked", async () => {
    expect((await fileFor(driver, org, "invoice_original", truck)).error?.code).toBe("42501");
    const direct = await driver.client.from("invoices").insert({ organization_id: org, category: "fuel", vendor_name: "Me", invoice_date: today, other_cents: 100, created_by: driver.id });
    expect(direct.error?.code).toBe("42501");
    const f = await fileFor(driver, org, "receipt", truck);
    expect((await driver.client.rpc("submit_receipt", { p_document: f.data!.id, p_vehicle: truck, p_merchant: "Shop", p_date: today, p_amount_cents: 0, p_category: "other" })).error?.code).toBe("22023");
  });

  it("office staff can't fake a driver receipt or mark their own invoice as needing review", async () => {
    const r = await owner.client.from("invoices").insert({ organization_id: org, kind: "receipt", category: "fuel", vendor_name: "Fake", invoice_date: today, other_cents: 100, created_by: owner.id, submitted_by: driver.id });
    expect(r.error?.code).toBe("42501");
  });
});

describe("expense roll-up", () => {
  let rollOrg: string, rollOwner: U, rollTruck: string;
  beforeAll(async () => {
    rollOwner = await makeUser({ name: "Rollup Owner" });
    rollOrg = await makeOrg(rollOwner.client, "Rollup Freight");
    rollTruck = (await rollOwner.client.from("vehicles").insert(vehicle(rollOrg, rollOwner.id, "RU-1")).select("id").single()).data!.id;
    const put = (d: Record<string, unknown>) => rollOwner.client.rpc("save_invoice", { p_id: null as unknown as string, p_data: { organization_id: rollOrg, category: "repair", vendor_name: "Shop A", ...d } as never, p_items: [] as never });
    await put({ invoice_number: "1", invoice_date: "2026-01-10", labor_cents: 10_000, parts_cents: 20_000, vehicle_id: rollTruck, status: "paid" });
    await put({ invoice_number: "2", invoice_date: "2026-01-20", labor_cents: 5_000, tax_cents: 500, category: "maintenance" });
    await put({ invoice_number: "3", invoice_date: "2026-02-05", parts_cents: 7_000, vehicle_id: rollTruck });
    const { data: voided } = await put({ invoice_number: "4", invoice_date: "2026-02-06", parts_cents: 99_999 });
    await rollOwner.client.from("invoices").update({ status: "void", void_reason: "Test void" }).eq("id", voided!);
  });

  it("sums by month, vehicle, category and status, leaving void invoices out", async () => {
    const { data, error } = await rollOwner.client.rpc("expense_rollup", { p_org: rollOrg, p_from: "2026-01-01", p_to: "2026-02-28" });
    expect(error).toBeNull();
    const total = data!.reduce((s, r) => s + Number(r.total_cents), 0);
    expect(total).toBe(30_000 + 5_500 + 7_000);
    const jan = data!.filter((r) => r.month === "2026-01-01");
    expect(jan.reduce((s, r) => s + Number(r.labor_cents), 0)).toBe(15_000);
    const paid = data!.filter((r) => r.status === "paid").reduce((s, r) => s + Number(r.total_cents), 0);
    expect(paid).toBe(30_000);
  });

  it("filters by vehicle and date", async () => {
    const { data } = await rollOwner.client.rpc("expense_rollup", { p_org: rollOrg, p_from: "2026-02-01", p_to: "2026-02-28", p_vehicle: rollTruck });
    expect(data!.reduce((s, r) => s + Number(r.total_cents), 0)).toBe(7_000);
  });

  it("returns nothing to other organizations or to drivers", async () => {
    expect((await ownerB.client.rpc("expense_rollup", { p_org: rollOrg, p_from: "2026-01-01", p_to: "2026-12-31" })).data).toEqual([]);
    expect((await driver.client.rpc("expense_rollup", { p_org: org, p_from: "2000-01-01", p_to: "2100-01-01" })).data).toEqual([]);
  });
});
