import type { Metadata } from "next";
import { Suspense } from "react";
import { getDb } from "@/lib/db";
import { requireRole } from "@/lib/auth/authorization";
import { ROLE_LABELS, isRole, type Role } from "@/lib/auth/roles";
import { RoleForm } from "./RoleForm";

export const metadata: Metadata = { title: "Utilisateurs et rôles · Club de tennis" };

// US-002 · Administrators give each member one or more roles, and see the history of changes.
export default function UtilisateursPage() {
  return (
    <main className="flex-1 bg-zinc-50 px-4 py-8">
      <div className="mx-auto max-w-4xl">
        <h1 className="text-2xl font-bold text-zinc-900">Utilisateurs et rôles</h1>
        <Suspense fallback={<p className="mt-6 text-zinc-600">Chargement…</p>}>
          <UsersAndHistory />
        </Suspense>
      </div>
    </main>
  );
}

type UserRow = { id: number; first_name: string; last_name: string; email: string };
type ChangeRow = {
  role: string;
  action: "ajout" | "retrait";
  changed_at: number;
  member: string;
  author: string | null;
};

// Dates are written on the server (UTC on Vercel): always show them in the club's time zone.
const dateFormat = new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Africa/Casablanca",
});

async function UsersAndHistory() {
  await requireRole("administrateur");
  const db = getDb();

  const users = db
    .prepare("SELECT id, first_name, last_name, email FROM users ORDER BY last_name, first_name")
    .all() as UserRow[];
  const roleRows = db.prepare("SELECT user_id, role FROM user_roles").all() as { user_id: number; role: string }[];
  const rolesByUser = new Map<number, Role[]>();
  for (const { user_id, role } of roleRows) {
    if (isRole(role)) rolesByUser.set(user_id, [...(rolesByUser.get(user_id) ?? []), role]);
  }

  const changes = db
    .prepare(
      `SELECT c.role, c.action, c.changed_at,
              m.first_name || ' ' || m.last_name AS member,
              a.first_name || ' ' || a.last_name AS author
       FROM role_changes c
       JOIN users m ON m.id = c.user_id
       LEFT JOIN users a ON a.id = c.changed_by
       ORDER BY c.changed_at DESC, c.id DESC
       LIMIT 50`,
    )
    .all() as ChangeRow[];

  return (
    <>
      <p className="mt-2 text-base text-zinc-700">
        Cochez les rôles de chaque membre puis enregistrez. Un membre peut cumuler plusieurs rôles.
      </p>
      <div className="mt-6 space-y-4">
        {users.map((u) => (
          <RoleForm
            key={u.id}
            userId={u.id}
            name={`${u.first_name} ${u.last_name} · ${u.email}`}
            roles={rolesByUser.get(u.id) ?? []}
          />
        ))}
      </div>

      <h2 className="mt-10 text-xl font-bold text-zinc-900">Journal des modifications</h2>
      {changes.length === 0 ? (
        <p className="mt-2 text-zinc-600">Aucune modification de rôle pour le moment.</p>
      ) : (
        <ul className="mt-3 divide-y divide-zinc-200 rounded-xl border border-zinc-200 bg-white">
          {changes.map((c, i) => (
            <li key={i} className="px-4 py-3 text-sm text-zinc-800">
              <span className="text-zinc-500">{dateFormat.format(c.changed_at)}</span> ·{" "}
              <strong>{c.member}</strong> : rôle « {isRole(c.role) ? ROLE_LABELS[c.role] : c.role} »{" "}
              {c.action === "ajout" ? "ajouté" : "retiré"} par {c.author ?? "un compte supprimé"}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
