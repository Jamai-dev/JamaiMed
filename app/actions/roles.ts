"use server";

import { refresh } from "next/cache";
import { get, run, transaction } from "@/lib/db";
import { getUserRoles, requireRole } from "@/lib/auth/authorization";
import { ROLE_LABELS, isRole, type Role } from "@/lib/auth/roles";

export type RolesFormState = { error?: string; message?: string };

const LAST_ADMIN = "Impossible : il doit rester au moins un administrateur.";

// Saves the roles of one member. Administrators only, checked here on the server.
// Every role added or removed is written to the history with its author and date.
export async function updateUserRoles(_prev: RolesFormState, formData: FormData): Promise<RolesFormState> {
  const admin = await requireRole("administrateur");

  const userId = Number(formData.get("userId"));
  const target = await get<{ id: number; first_name: string; last_name: string }>(
    "SELECT id, first_name, last_name FROM users WHERE id = ?",
    [userId],
  );
  if (!target) return { error: "Membre introuvable." };
  const wanted = new Set(formData.getAll("roles").filter(isRole));

  // Read, check and write inside one write transaction: two administrators saving at the
  // same time cannot both remove the last administrator role.
  const outcome = await transaction(async (tx) => {
    const current = new Set(await getUserRoles(target.id, tx));
    const toAdd = [...wanted].filter((r) => !current.has(r));
    const toRemove = [...current].filter((r) => !wanted.has(r));
    if (toAdd.length === 0 && toRemove.length === 0) return { toAdd, toRemove };

    if (toRemove.includes("administrateur")) {
      const row = await get<{ admins: number }>(
        "SELECT COUNT(*) AS admins FROM user_roles WHERE role = 'administrateur'",
        [],
        tx,
      );
      if (!row || row.admins <= 1) return { error: LAST_ADMIN };
    }

    const now = Date.now();
    for (const role of toAdd) {
      await run("INSERT OR IGNORE INTO user_roles (user_id, role) VALUES (?, ?)", [target.id, role], tx);
      await run(
        "INSERT INTO role_changes (user_id, role, action, changed_by, changed_at) VALUES (?, ?, 'ajout', ?, ?)",
        [target.id, role, admin.user.id, now],
        tx,
      );
    }
    for (const role of toRemove) {
      await run("DELETE FROM user_roles WHERE user_id = ? AND role = ?", [target.id, role], tx);
      await run(
        "INSERT INTO role_changes (user_id, role, action, changed_by, changed_at) VALUES (?, ?, 'retrait', ?, ?)",
        [target.id, role, admin.user.id, now],
        tx,
      );
    }
    return { toAdd, toRemove };
  });

  if ("error" in outcome) return { error: outcome.error };
  const { toAdd, toRemove } = outcome;
  if (toAdd.length === 0 && toRemove.length === 0) return { message: "Aucun changement." };

  refresh();
  const describe = (roles: Role[]) => roles.map((r) => ROLE_LABELS[r]).join(", ");
  const parts = [
    toAdd.length ? `ajouté : ${describe(toAdd)}` : "",
    toRemove.length ? `retiré : ${describe(toRemove)}` : "",
  ].filter(Boolean);
  return { message: `${target.first_name} ${target.last_name} — ${parts.join(" ; ")}.` };
}
