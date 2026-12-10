"use client";

import { useActionState } from "react";
import { updateUserRoles, type RolesFormState } from "@/app/actions/roles";
import { ROLES, ROLE_LABELS, type Role } from "@/lib/auth/roles";

// One member's roles, as checkboxes, with a save button.
export function RoleForm({ userId, name, roles }: { userId: number; name: string; roles: Role[] }) {
  const [state, formAction, pending] = useActionState<RolesFormState, FormData>(updateUserRoles, {});

  return (
    <form action={formAction} className="rounded-xl border border-zinc-200 bg-white p-4">
      <input type="hidden" name="userId" value={userId} />
      <fieldset>
        <legend className="text-base font-semibold text-zinc-900">{name}</legend>
        <div className="mt-2 grid grid-cols-1 gap-x-4 sm:grid-cols-2">
          {ROLES.map((role) => (
            <label key={role} className="flex min-h-11 items-center gap-3 text-base text-zinc-800">
              <input
                type="checkbox"
                name="roles"
                value={role}
                defaultChecked={roles.includes(role)}
                className="h-5 w-5 accent-emerald-800"
              />
              {ROLE_LABELS[role]}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="min-h-11 rounded-lg bg-emerald-800 px-4 text-base font-semibold text-white hover:bg-emerald-900 disabled:opacity-60"
        >
          {pending ? "Enregistrement…" : "Enregistrer"}
        </button>
        {state.error && (
          <p role="alert" className="text-sm text-red-800">
            {state.error}
          </p>
        )}
        {state.message && (
          <p role="status" className="text-sm text-emerald-900">
            {state.message}
          </p>
        )}
      </div>
    </form>
  );
}
