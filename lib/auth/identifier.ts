// A member signs in with an email or a phone number.
// This file turns what they typed into a clean, comparable value.

export type Identifier =
  | { kind: "email"; value: string }
  | { kind: "phone"; value: string };

// Moroccan numbers are accepted as 06…, 07…, 05…, +212…, 00212…
// and always stored as +212XXXXXXXXX. Other international numbers keep their "+" form.
export function normalizePhone(raw: string): string | null {
  const compact = raw.replace(/[\s.\-()]/g, "");
  if (/^0[5-7]\d{8}$/.test(compact)) return `+212${compact.slice(1)}`;
  if (/^00\d{8,15}$/.test(compact)) return `+${compact.slice(2)}`;
  if (/^\+\d{8,15}$/.test(compact)) return compact;
  return null;
}

// Longest valid email address. Checking the length first also protects the
// server from very long, crafted inputs that would make the checks slow.
export const MAX_IDENTIFIER_LENGTH = 254;

export function parseIdentifier(raw: string): Identifier | null {
  if (raw.length > MAX_IDENTIFIER_LENGTH) return null;
  const value = raw.trim();
  if (!value) return null;
  if (value.includes("@")) {
    const email = value.toLowerCase();
    // Domain parts are split on dots without overlap, so the check stays fast on any input.
    return /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(email) ? { kind: "email", value: email } : null;
  }
  const phone = normalizePhone(value);
  return phone ? { kind: "phone", value: phone } : null;
}
