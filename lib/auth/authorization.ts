import "server-only";
import { forbidden, redirect } from "next/navigation";
import { getDb, type User } from "@/lib/db";
import { isRole, type Role } from "./roles";
import { getSession } from "./session";

export type Member = { user: User; roles: Role[] };

export function getUserRoles(userId: number): Role[] {
  const rows = getDb().prepare("SELECT role FROM user_roles WHERE user_id = ?").all(userId) as { role: string }[];
  return rows.map((r) => r.role).filter(isRole);
}

// The signed-in member and their roles. Sends visitors to the sign-in page.
export async function requireUser(): Promise<Member> {
  const session = await getSession();
  if (session.status === "expired") redirect("/connexion?info=inactivite");
  if (session.status !== "ok") redirect("/connexion");
  return { user: session.user, roles: getUserRoles(session.user.id) };
}

// Server-side check, to call at the start of every protected page and action.
// A member without one of the allowed roles gets "Accès refusé" (HTTP 403):
// hiding a menu is not enough, the server itself refuses.
export async function requireRole(...allowed: Role[]): Promise<Member> {
  const member = await requireUser();
  if (!member.roles.some((role) => allowed.includes(role))) forbidden();
  return member;
}
