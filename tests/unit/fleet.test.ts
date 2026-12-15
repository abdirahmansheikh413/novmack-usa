import { describe, expect, it } from "vitest";
import { sniffMime } from "@/lib/services/documents";
import { driverSchema, mileageSchema, uploadRequestSchema, vehicleSchema } from "@/lib/validation/fleet";

const base = { unitNumber: "101", make: "Volvo", model: "VNL", year: "2021", odometerMiles: "1200", category: "semi_truck", status: "active", vin: "", licensePlate: "", licenseState: "", engineType: "", notes: "" };

describe("vehicleSchema", () => {
  it("accepts a minimal vehicle and normalizes optional fields", () => {
    const r = vehicleSchema.parse(base);
    expect(r).toMatchObject({ year: 2021, odometerMiles: 1200, vin: undefined, licenseState: undefined });
  });
  it("uppercases and validates VINs (no I, O or Q)", () => {
    expect(vehicleSchema.parse({ ...base, vin: "1fuj gld r 0 clbp8834".replace(/ /g, "") }).vin).toBe("1FUJGLDR0CLBP8834");
    expect(vehicleSchema.safeParse({ ...base, vin: "1FUJGLDR0CLBP883O" }).success).toBe(false);
    expect(vehicleSchema.safeParse({ ...base, vin: "SHORT" }).success).toBe(false);
  });
  it("rejects bad years, negative miles and unknown categories", () => {
    expect(vehicleSchema.safeParse({ ...base, year: "1900" }).success).toBe(false);
    expect(vehicleSchema.safeParse({ ...base, odometerMiles: "-5" }).success).toBe(false);
    expect(vehicleSchema.safeParse({ ...base, category: "spaceship" }).success).toBe(false);
  });
  it("only accepts real US state codes", () => {
    expect(vehicleSchema.parse({ ...base, licenseState: "tx" }).licenseState).toBe("TX");
    expect(vehicleSchema.safeParse({ ...base, licenseState: "ZZ" }).success).toBe(false);
  });
});

describe("driverSchema and mileageSchema", () => {
  it("allows a driver without email, rejects a bad one", () => {
    expect(driverSchema.parse({ fullName: "Ana Diaz", email: "", phone: "", licenseNumber: "", licenseState: "", licenseExpiresOn: "", notes: "" }).email).toBeUndefined();
    expect(driverSchema.safeParse({ fullName: "Ana Diaz", email: "nope", phone: "", licenseNumber: "", licenseState: "", licenseExpiresOn: "", notes: "" }).success).toBe(false);
  });
  it("requires whole, non-negative miles", () => {
    expect(mileageSchema.safeParse({ odometerMiles: "100.5", note: "" }).success).toBe(false);
    expect(mileageSchema.parse({ odometerMiles: "100", note: "" }).odometerMiles).toBe(100);
  });
});

describe("uploads", () => {
  const req = { vehicleId: "6f1c2a8e-3b4d-4e5f-8a9b-0c1d2e3f4a5b", kind: "registration", fileName: "reg.pdf", mimeType: "application/pdf", size: 1000 };
  it("rejects unsupported types and files over 15 MB", () => {
    expect(uploadRequestSchema.safeParse(req).success).toBe(true);
    expect(uploadRequestSchema.safeParse({ ...req, mimeType: "image/svg+xml" }).success).toBe(false);
    expect(uploadRequestSchema.safeParse({ ...req, mimeType: "text/html" }).success).toBe(false);
    expect(uploadRequestSchema.safeParse({ ...req, size: 16 * 1024 * 1024 }).success).toBe(false);
    expect(uploadRequestSchema.safeParse({ ...req, kind: "invoice_original" }).success).toBe(false);
  });
  it("detects real file types from their first bytes", () => {
    const b = (...x: number[]) => new Uint8Array([...x, ...new Array(16).fill(0)]);
    expect(sniffMime(new TextEncoder().encode("%PDF-1.7\n"))).toBe("application/pdf");
    expect(sniffMime(b(0xff, 0xd8, 0xff, 0xe0))).toBe("image/jpeg");
    expect(sniffMime(b(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toBe("image/png");
    expect(sniffMime(new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 "))).toBe("image/webp");
    expect(sniffMime(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
    expect(sniffMime(new TextEncoder().encode("<html><script>"))).toBeNull();
  });
});
