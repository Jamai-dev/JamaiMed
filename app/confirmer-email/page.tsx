import type { Metadata } from "next";
import { Suspense } from "react";
import { Alert, AuthShell } from "@/app/components/ui";
import { ConfirmForm } from "./ConfirmForm";

export const metadata: Metadata = { title: "Confirmer mon email · Club de tennis" };

type SearchParams = PageProps<"/confirmer-email">["searchParams"];

// US-003 · Reached from the validation link sent to the new address: /confirmer-email?token=…
export default function ConfirmerEmailPage(props: PageProps<"/confirmer-email">) {
  return (
    <AuthShell title="Nouvelle adresse email">
      <Suspense fallback={null}>
        <FormForToken searchParams={props.searchParams} />
      </Suspense>
    </AuthShell>
  );
}

async function FormForToken({ searchParams }: { searchParams: SearchParams }) {
  const { token } = await searchParams;
  if (typeof token !== "string" || !token) {
    return <Alert tone="error">Ce lien est incomplet. Refaites la demande depuis votre profil.</Alert>;
  }
  return <ConfirmForm token={token} />;
}
