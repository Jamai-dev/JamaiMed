"use client";

import Link from "next/link";
import { useActionState } from "react";
import { confirmEmailChange, type ProfileFormState } from "@/app/actions/profil";
import { Alert, SubmitButton } from "@/app/components/ui";

// The change only happens when the member clicks the button, not when the page opens:
// email scanners that open links automatically cannot use up the link.
export function ConfirmForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState<ProfileFormState, FormData>(confirmEmailChange, {});

  if (state.message) {
    return (
      <div className="space-y-5">
        <Alert tone="info">{state.message}</Alert>
        <Link href="/" className="inline-flex min-h-11 items-center font-medium text-emerald-800 underline">
          Aller à mon espace
        </Link>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-5">
      {state.error && <Alert tone="error">{state.error}</Alert>}
      <input type="hidden" name="token" value={token} />
      <p className="text-base text-zinc-700">Confirmez que cette nouvelle adresse email est bien la vôtre.</p>
      <SubmitButton pending={pending}>Confirmer ma nouvelle adresse</SubmitButton>
    </form>
  );
}
