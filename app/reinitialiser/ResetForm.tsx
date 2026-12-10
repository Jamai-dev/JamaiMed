"use client";

import Link from "next/link";
import { useActionState } from "react";
import { resetPassword, type FormState } from "@/app/actions/auth";
import { Alert, Field, SubmitButton } from "@/app/components/ui";

export function ResetForm({ token }: { token: string }) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(resetPassword, {});

  return (
    <form action={formAction} className="space-y-5">
      {state.error && <Alert tone="error">{state.error}</Alert>}
      <input type="hidden" name="token" value={token} />
      <Field
        label="Nouveau mot de passe"
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={8}
        required
      />
      <Field
        label="Confirmez le mot de passe"
        name="confirm"
        type="password"
        autoComplete="new-password"
        minLength={8}
        required
      />
      <SubmitButton pending={pending}>Enregistrer</SubmitButton>
      <p className="text-center">
        <Link href="/mot-de-passe-oublie" className="inline-flex min-h-11 items-center text-base font-medium text-emerald-800 underline">
          Demander un nouveau lien
        </Link>
      </p>
    </form>
  );
}
