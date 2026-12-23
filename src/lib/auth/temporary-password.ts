import "server-only";

import { randomBytes } from "node:crypto";

/** 14 random bytes as base64url (~19 chars): shown to the manager once, never stored, changed by its owner after signing in. */
export function generateTemporaryPassword(): string {
  return randomBytes(14).toString("base64url");
}
