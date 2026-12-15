import "server-only";
import { createHash, randomBytes } from "node:crypto";

/** 32 random bytes, URL-safe. Only its SHA-256 is stored; the token itself exists only in the link. */
export function newInviteToken() {
  const token = randomBytes(32).toString("base64url");
  return { token, hashHex: "\\x" + createHash("sha256").update(token, "utf8").digest("hex") };
}
