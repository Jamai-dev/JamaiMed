// US-001 security rules. Values can be lowered in .env.local to test quickly.
export const MAX_FAILED_ATTEMPTS = Number(process.env.AUTH_MAX_FAILED_ATTEMPTS ?? 5);
export const LOCKOUT_MINUTES = Number(process.env.AUTH_LOCKOUT_MINUTES ?? 15);
export const RESET_LINK_MINUTES = Number(process.env.AUTH_RESET_LINK_MINUTES ?? 30);
// NEXT_PUBLIC_ so the browser timer uses the same value as the server.
export const INACTIVITY_MINUTES = Number(process.env.NEXT_PUBLIC_INACTIVITY_MINUTES ?? 30);

export const SESSION_COOKIE = "club_session";
