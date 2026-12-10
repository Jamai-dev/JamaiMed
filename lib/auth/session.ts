import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { USER_COLUMNS, getDb, type User } from "@/lib/db";
import { hashToken, newToken } from "./password";
import { INACTIVITY_MINUTES, SESSION_COOKIE } from "./settings";

export type SessionCheck =
  | { status: "ok"; user: User }
  | { status: "none" }
  | { status: "expired" }; // signed out after inactivity

// Opens a session for the user and stores its token in an httpOnly cookie.
// Only callable from a Server Action (cookies can only be set there).
export async function createSession(userId: number): Promise<void> {
  const token = newToken();
  const now = Date.now();
  getDb()
    .prepare("INSERT INTO sessions (token_hash, user_id, created_at, last_seen_at) VALUES (?, ?, ?, ?)")
    .run(hashToken(token), userId, now, now);

  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

// Returns the signed-in user. The session ends on the server after
// INACTIVITY_MINUTES without any request, whatever the browser does.
// Wrapped in cache(): within one page render, the menu and the page share a single check.
// Otherwise the first check would end an expired session and the second one would no longer
// see it, losing the "signed out after inactivity" message.
export const getSession = cache(async (): Promise<SessionCheck> => {
  // Database read + current time: must run on each request, never at build/prefetch time.
  await connection();
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return { status: "none" };

  const db = getDb();
  const tokenHash = hashToken(token);
  const row = db
    .prepare(
      `SELECT s.last_seen_at, ${USER_COLUMNS} FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?`,
    )
    .get(tokenHash) as (User & { last_seen_at: number }) | undefined;
  if (!row) return { status: "none" };

  const now = Date.now();
  if (now - row.last_seen_at > INACTIVITY_MINUTES * 60_000) {
    db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(tokenHash);
    return { status: "expired" };
  }

  db.prepare("UPDATE sessions SET last_seen_at = ? WHERE token_hash = ?").run(now, tokenHash);
  const { last_seen_at: _lastSeen, ...user } = row;
  void _lastSeen;
  return { status: "ok", user };
});

// Ends the current session (database row and cookie). Server Action only.
export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token) getDb().prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashToken(token));
  cookieStore.delete(SESSION_COOKIE);
}
