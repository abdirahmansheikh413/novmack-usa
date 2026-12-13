import { z } from "zod";
import { email, language, name, optionalText, phone } from "./common";

export const organizationSchema = z.object({
  companyName: z.string().trim().min(2, "Enter your company name").max(120),
  contactName: name,
  contactEmail: email,
  contactPhone: phone,
  fleetSize: z.coerce.number({ error: "Enter a number" }).int("Whole trucks only").min(1, "At least 1").max(100000),
  addressLine1: z.string().trim().min(3, "Enter a street address").max(200),
  addressLine2: optionalText(200),
  city: z.string().trim().min(2, "Enter a city").max(100),
  state: z.string().trim().min(2, "Enter a state").max(100),
  postalCode: z.string().trim().regex(/^[A-Za-z0-9 \-]{3,12}$/, "Enter a valid ZIP or postal code"),
  country: z.string().trim().regex(/^[A-Za-z]{2}$/, "Two-letter country code").default("US").transform((v) => v.toUpperCase()),
  language,
});

export const profileSchema = z.object({ fullName: name, phone, language });
