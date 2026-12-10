"use server";

import { refresh } from "next/cache";
import { getDb } from "@/lib/db";
import { getUserRoles, requireRole } from "@/lib/auth/authorization";
import { ROLE_LABELS, isRole, type Role } from "@/lib/auth/roles";

export type RolesFormState = { error?: string; message?: string };

// Saves the roles of one member. Administrators only, checked here on the server.
// Every role added or removed is written to the history with its author and date.
export async function updateUserRoles(_prev: RolesFormState, formData: FormData): Promise<RolesFormState> {
  const admin = await requireRole("administrateur");

  const userId = Number(formData.get("userId"));
  const db = getDb();
  const target = db.prepare("SELECT id, first_name, last_name FROM users WHERE id = ?").get(userId) as
    | { id: number; first_name: string; last_name: string }
    | undefined;
  if (!target) return { error: "Membre introuvable." };

  const wanted = new Set(formData.getAll("roles").filter(isRole));
  const current = new Set(getUserRoles(target.id));
  const toAdd = [...wanted].filter((r) => !current.has(r));
  const toRemove = [...current].filter((r) => !wanted.has(r));
  if (toAdd.length === 0 && toRemove.length === 0) return { message: "Aucun changement." };

  if (toRemove.includes("administrateur")) {
    const { admins } = db
      .prepare("SELECT COUNT(*) AS admins FROM user_roles WHERE role = 'administrateur'")
      .get() as { admins: number };
    if (admins <= 1) {
      return { error: "Impossible : il doit rester au moins un administrateur." };
    }
  }

  const now = Date.now();
  const addRole = db.prepare("INSERT OR IGNORE INTO user_roles (user_id, role) VALUES (?, ?)");
  const removeRole = db.prepare("DELETE FROM user_roles WHERE user_id = ? AND role = ?");
  const logChange = db.prepare(
    "INSERT INTO role_changes (user_id, role, action, changed_by, changed_at) VALUES (?, ?, ?, ?, ?)",
  );

  // All changes are saved together, or none if something fails.
  db.exec("BEGIN");
  try {
    for (const role of toAdd) {
      addRole.run(target.id, role);
      logChange.run(target.id, role, "ajout", admin.user.id, now);
    }
    for (const role of toRemove) {
      removeRole.run(target.id, role);
      logChange.run(target.id, role, "retrait", admin.user.id, now);
    }
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }

  refresh();
  const describe = (roles: Role[]) => roles.map((r) => ROLE_LABELS[r]).join(", ");
  const parts = [
    toAdd.length ? `ajouté : ${describe(toAdd)}` : "",
    toRemove.length ? `retiré : ${describe(toRemove)}` : "",
  ].filter(Boolean);
  return { message: `${target.first_name} ${target.last_name} — ${parts.join(" ; ")}.` };
}
