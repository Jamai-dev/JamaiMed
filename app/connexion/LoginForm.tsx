"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signIn, type FormState } from "@/app/actions/auth";
import { Alert, Field, SubmitButton } from "@/app/components/ui";

export function LoginForm() {
  const [state, formAction, pending] = useActionState<FormState, FormData>(signIn, {});

  return (
    <form action={formAction} className="space-y-5">
      {state.error && <Alert tone="error">{state.error}</Alert>}
      <Field
        label="Email ou téléphone"
        name="identifier"
        type="text"
        autoComplete="username"
        inputMode="email"
        placeholder="exemple@mail.com ou 06 12 34 56 78"
        required
      />
      <Field label="Mot de passe" name="password" type="password" autoComplete="current-password" required />
      <SubmitButton pending={pending}>Se connecter</SubmitButton>
      <p className="text-center">
        <Link
          href="/mot-de-passe-oublie"
          className="inline-flex min-h-11 items-center text-base font-medium text-emerald-800 underline"
        >
          Mot de passe oublié ?
        </Link>
      </p>
    </form>
  );
}
