import "server-only";
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

// Passwords are never stored: only a salted scrypt hash ("scrypt$salt$hash").
export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [scheme, salt, hash] = stored.split("$");
  if (scheme !== "scrypt" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "hex");
  const actual = scryptSync(password, salt, expected.length);
  return timingSafeEqual(actual, expected);
}

// Hash of a password nobody knows, created once. When a sign-in names an unknown
// account, we still check the password against it, so the response takes as long
// as for a real member and does not reveal who belongs to the club.
let dummyHash: string | undefined;
export function verifyAgainstDummy(password: string): void {
  dummyHash ??= hashPassword(randomBytes(16).toString("hex"));
  verifyPassword(password, dummyHash);
}

// Passwords longer than this are refused before hashing.
export const MAX_PASSWORD_LENGTH = 128;

// Random token for session cookies and reset links, and the hash we store for it.
export function newToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
