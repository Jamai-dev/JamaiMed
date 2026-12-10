import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Alert, AuthShell } from "@/app/components/ui";
import { ResetForm } from "./ResetForm";

export const metadata: Metadata = { title: "Nouveau mot de passe · Club de tennis" };

type SearchParams = PageProps<"/reinitialiser">["searchParams"];

// Reached from the reset link: /reinitialiser?token=…
export default function ReinitialiserPage(props: PageProps<"/reinitialiser">) {
  return (
    <AuthShell title="Nouveau mot de passe">
      <Suspense fallback={null}>
        <FormForToken searchParams={props.searchParams} />
      </Suspense>
    </AuthShell>
  );
}

async function FormForToken({ searchParams }: { searchParams: SearchParams }) {
  const { token } = await searchParams;
  if (typeof token !== "string" || !token) {
    return (
      <div className="space-y-5">
        <Alert tone="error">Ce lien est incomplet. Demandez un nouveau lien de réinitialisation.</Alert>
        <Link href="/mot-de-passe-oublie" className="inline-flex min-h-11 items-center font-medium text-emerald-800 underline">
          Mot de passe oublié
        </Link>
      </div>
    );
  }
  return <ResetForm token={token} />;
}
