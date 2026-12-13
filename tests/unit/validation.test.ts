import { describe, expect, it } from "vitest";
import { password, registerSchema, resetPasswordSchema, safeNext } from "@/lib/validation/auth";
import { demoRequestSchema } from "@/lib/validation/marketing";
import { organizationSchema } from "@/lib/validation/onboarding";
import { invalid } from "@/lib/forms";

describe("password policy", () => {
  it("rejects short, letter-only and digit-only passwords", () => {
    expect(password.safeParse("short1").success).toBe(false);
    expect(password.safeParse("onlyletters").success).toBe(false);
    expect(password.safeParse("1234567890").success).toBe(false);
  });
  it("accepts 10+ characters with letters and digits", () => {
    expect(password.safeParse("truckstop42").success).toBe(true);
  });
  it("requires matching confirmation on reset", () => {
    expect(resetPasswordSchema.safeParse({ password: "truckstop42", confirmPassword: "truckstop43" }).success).toBe(false);
  });
});

describe("safeNext (open-redirect protection)", () => {
  it.each(["https://evil.example", "//evil.example", "/\\evil.example", "javascript:alert(1)", undefined, 42])("rejects %s", (v) => {
    expect(safeNext(v)).toBe("/overview");
  });
  it("keeps same-site paths", () => {
    expect(safeNext("/settings")).toBe("/settings");
  });
});

describe("form schemas", () => {
  it("normalizes email case on register", () => {
    const r = registerSchema.parse({ fullName: "Dana Ruiz", email: "Dana@Example.COM", password: "truckstop42" });
    expect(r.email).toBe("dana@example.com");
  });
  it("requires a fleet size choice on demo requests", () => {
    const r = demoRequestSchema.safeParse({ name: "Dana Ruiz", email: "d@example.com", company: "Ruiz Freight" });
    expect(r.success).toBe(false);
  });
  it("coerces fleet size and uppercases country on onboarding", () => {
    const r = organizationSchema.parse({
      companyName: "Ruiz Freight", contactName: "Dana Ruiz", contactEmail: "d@example.com", fleetSize: "12",
      addressLine1: "100 Main St", city: "Dallas", state: "TX", postalCode: "75201", country: "us", language: "en",
    });
    expect(r.fleetSize).toBe(12);
    expect(r.country).toBe("US");
  });
  it("rejects a zero-vehicle fleet", () => {
    const r = organizationSchema.safeParse({ companyName: "X Co", contactName: "Dana Ruiz", contactEmail: "d@example.com", fleetSize: "0", addressLine1: "100 Main St", city: "Dallas", state: "TX", postalCode: "75201", language: "en" });
    expect(r.success).toBe(false);
  });
});

describe("invalid() form state", () => {
  it("never echoes passwords back to the browser", () => {
    const parsed = registerSchema.safeParse({ fullName: "D", email: "bad", password: "x" });
    if (parsed.success) throw new Error("expected failure");
    const state = invalid(parsed.error, { fullName: "D", email: "bad", password: "secret-value-1" });
    expect(JSON.stringify(state)).not.toContain("secret-value-1");
    expect(state.fieldErrors?.email?.length).toBeGreaterThan(0);
  });
});
