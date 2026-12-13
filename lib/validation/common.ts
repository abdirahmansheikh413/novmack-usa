import { z } from "zod";

export const email = z.email("Enter a valid email address").max(254).transform((v) => v.toLowerCase());
export const phone = z
  .string()
  .regex(/^[0-9+()\-. ]{7,25}$/, "Enter a valid phone number")
  .optional()
  .or(z.literal("").transform(() => undefined));
export const name = z.string().trim().min(2, "At least 2 characters").max(120, "120 characters at most");
export const optionalText = (max: number) =>
  z.string().trim().max(max, `${max} characters at most`).optional().or(z.literal("").transform(() => undefined));
export const LANGUAGES = [
  { value: "en", label: "English" },
  { value: "es", label: "Español" },
] as const;
export const language = z.enum(["en", "es"]);
