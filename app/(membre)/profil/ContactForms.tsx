"use client";

import { useActionState } from "react";
import { requestEmailChange, updatePhone, type ProfileFormState } from "@/app/actions/profil";
import { Field } from "@/app/components/ui";

function Feedback({ state }: { state: ProfileFormState }) {
  if (state.error) {
    return (
      <p role="alert" className="text-sm text-red-800">
        {state.error}
      </p>
    );
  }
  if (state.message) {
    return (
      <p role="status" className="text-sm text-emerald-900">
        {state.message}
      </p>
    );
  }
  return null;
}

const buttonClass =
  "min-h-11 rounded-lg bg-emerald-800 px-4 text-base font-semibold text-white hover:bg-emerald-900 disabled:opacity-60";

export function PhoneForm({ phone }: { phone: string | null }) {
  const [state, action, pending] = useActionState<ProfileFormState, FormData>(updatePhone, {});
  return (
    <form action={action} className="space-y-3">
      <Field
        label="Téléphone"
        name="phone"
        type="tel"
        autoComplete="tel"
        maxLength={40}
        defaultValue={phone ?? ""}
        placeholder="06 12 34 56 78"
      />
      <button type="submit" disabled={pending} className={buttonClass}>
        {pending ? "Enregistrement…" : "Enregistrer le téléphone"}
      </button>
      <Feedback state={state} />
    </form>
  );
}

export function EmailForm({ email, pendingEmail }: { email: string; pendingEmail: string | null }) {
  const [state, action, pending] = useActionState<ProfileFormState, FormData>(requestEmailChange, {});
  return (
    <form action={action} className="space-y-3">
      <p className="text-base text-zinc-700">
        Adresse actuelle : <strong>{email}</strong>
      </p>
      {pendingEmail && !state.message && (
        <p className="text-sm text-amber-900">
          En attente de confirmation : {pendingEmail}. Ouvrez le lien reçu à cette adresse.
        </p>
      )}
      <Field label="Nouvelle adresse email" name="email" type="email" autoComplete="email" maxLength={254} required />
      <button type="submit" disabled={pending} className={buttonClass}>
        {pending ? "Envoi…" : "Envoyer le lien de validation"}
      </button>
      <Feedback state={state} />
      {state.simulatedLink && (
        <div className="rounded-lg border border-dashed border-amber-400 bg-amber-50 p-3 text-sm text-amber-900">
          <p className="font-semibold">Message simulé (version de développement)</p>
          <p className="mt-1">L&apos;envoi d&apos;email n&apos;est pas encore branché. Voici le lien reçu :</p>
          <a href={state.simulatedLink} className="mt-2 inline-flex min-h-11 items-center font-medium underline">
            Confirmer ma nouvelle adresse
          </a>
        </div>
      )}
    </form>
  );
}
