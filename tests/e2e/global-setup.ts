import { config } from "dotenv";

/** Clears local rate-limit counters so repeated test runs from 127.0.0.1 aren't throttled. */
export default async function globalSetup() {
  config({ path: ".env.local", quiet: true });
  const { admin } = await import("./support");
  await admin.from("rate_limits").delete().neq("key", "");
}
