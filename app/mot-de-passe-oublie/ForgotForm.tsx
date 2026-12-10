"use client";

import Link from "next/link";
import { useActionState } from "react";
import { requestPasswordReset, type FormState } from "@/app/actions/auth";
import { Alert, Field, SubmitButton } from "@/app/components/ui";

export function ForgotForm({ initialError }: { initialError?: string }) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(requestPasswordReset, {
    error: initialError,
  });

  return (
    <form action={formAction} className="space-y-5">
      {state.error && <Alert tone="error">{state.error}</Alert>}
      {state.message ? (
        <>
          <Alert tone="info">{state.message}</Alert>
          {state.simulatedLink && (
            <div className="rounded-lg border border-dashed border-amber-400 bg-amber-50 p-3 text-sm text-amber-900">
              <p className="font-semibold">Message simulé (version de développement)</p>
              <p className="mt-1">L&apos;envoi d&apos;email et de SMS n&apos;est pas encore branché. Voici le lien reçu :</p>
              <a href={state.simulatedLink} className="mt-2 inline-flex min-h-11 items-center break-all font-medium underline">
                Choisir un nouveau mot de passe
              </a>
            </div>
          )}
        </>
      ) : (
        <>
          <p className="text-base text-zinc-700">
            Indiquez votre email ou votre téléphone : nous vous envoyons un lien pour choisir un nouveau mot
            de passe.
          </p>
          <Field
            label="Email ou téléphone"
            name="identifier"
            type="text"
            autoComplete="username"
            inputMode="email"
            required
          />
          <SubmitButton pending={pending}>Envoyer le lien</SubmitButton>
        </>
      )}
      <p className="text-center">
        <Link href="/connexion" className="inline-flex min-h-11 items-center text-base font-medium text-emerald-800 underline">
          Retour à la connexion
        </Link>
      </p>
    </form>
  );
}
