import { z } from "zod";
import { email, name, optionalText, phone } from "./common";

export const FLEET_SIZES = ["1-10", "11-50", "51-200", "200+"] as const;

export const demoRequestSchema = z.object({
  name,
  email,
  company: z.string().trim().min(2, "Enter your company name").max(160),
  phone,
  fleetSize: z.enum(FLEET_SIZES, { error: "Choose a fleet size" }),
  message: optionalText(4000),
});

export const contactSchema = z.object({
  name,
  email,
  company: optionalText(160),
  message: z.string().trim().min(10, "Tell us a little more (10+ characters)").max(4000),
});
