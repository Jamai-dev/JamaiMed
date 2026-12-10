import "server-only";
import { forbidden, redirect } from "next/navigation";
import type { Transaction } from "@libsql/client";
import { all, type User } from "@/lib/db";
import { isRole, type Role } from "./roles";
import { getSession } from "./session";

export type Member = { user: User; roles: Role[] };

export async function getUserRoles(userId: number, tx?: Transaction): Promise<Role[]> {
  const rows = await all<{ role: string }>("SELECT role FROM user_roles WHERE user_id = ?", [userId], tx);
  return rows.map((r) => r.role).filter(isRole);
}

// The signed-in member and their roles. Sends visitors to the sign-in page.
export async function requireUser(): Promise<Member> {
  const session = await getSession();
  if (session.status === "expired") redirect("/connexion?info=inactivite");
  if (session.status !== "ok") redirect("/connexion");
  return { user: session.user, roles: await getUserRoles(session.user.id) };
}

// Server-side check, to call at the start of every protected page and action.
// A member without one of the allowed roles gets the "Accès refusé" screen and no data:
// hiding a menu is not enough, the server itself refuses. (Inside a <Suspense> the page
// has already started streaming, so the HTTP status stays 200 instead of 403.)
export async function requireRole(...allowed: Role[]): Promise<Member> {
  const member = await requireUser();
  if (!member.roles.some((role) => allowed.includes(role))) forbidden();
  return member;
}
