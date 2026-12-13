"use server";

import { contactSchema, demoRequestSchema } from "@/lib/validation/marketing";
import { formToObject, invalid, type FormState } from "@/lib/forms";
import { allow } from "@/lib/services/rate-limit";
import { saveLead } from "@/lib/services/demo-requests";
import { clientIp } from "@/lib/request";

const TOO_MANY: FormState = { ok: false, message: "Too many requests from your network. Please try again in a few minutes." };

export async function submitDemoRequest(_prev: FormState, fd: FormData): Promise<FormState> {
  const values = formToObject(fd);
  if (values.website) return { ok: true, message: "Thanks — we'll be in touch within one business day." }; // honeypot
  const parsed = demoRequestSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  if (!(await allow(`lead:${await clientIp()}`, 5, 600))) return { ...TOO_MANY, values };
  try {
    await saveLead({ source: "demo", ...parsed.data });
  } catch (e) {
    console.error(e);
    return { ok: false, message: "Something went wrong saving your request. Please try again.", values };
  }
  return { ok: true, message: "Thanks — your demo request is in. We'll reply within one business day." };
}

export async function submitContact(_prev: FormState, fd: FormData): Promise<FormState> {
  const values = formToObject(fd);
  if (values.website) return { ok: true, message: "Thanks — we'll reply within one business day." };
  const parsed = contactSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  if (!(await allow(`lead:${await clientIp()}`, 5, 600))) return { ...TOO_MANY, values };
  try {
    await saveLead({ source: "contact", ...parsed.data });
  } catch (e) {
    console.error(e);
    return { ok: false, message: "Something went wrong sending your message. Please try again.", values };
  }
  return { ok: true, message: "Thanks — your message was received. We'll reply within one business day." };
}
