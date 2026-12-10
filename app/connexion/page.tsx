import type { Metadata } from "next";
import { Suspense } from "react";
import { Alert, AuthShell } from "@/app/components/ui";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Connexion · Club de tennis" };

const INFO_MESSAGES: Record<string, string> = {
  inactivite: "Vous avez été déconnecté après une période d'inactivité. Reconnectez-vous.",
  "mot-de-passe-modifie": "Votre mot de passe a été modifié. Connectez-vous avec le nouveau.",
};

export default function ConnexionPage(props: PageProps<"/connexion">) {
  return (
    <AuthShell title="Connexion">
      <Suspense fallback={null}>
        <InfoMessage searchParams={props.searchParams} />
      </Suspense>
      <LoginForm />
    </AuthShell>
  );
}

async function InfoMessage({ searchParams }: { searchParams: PageProps<"/connexion">["searchParams"] }) {
  const { info } = await searchParams;
  const message = typeof info === "string" ? INFO_MESSAGES[info] : undefined;
  if (!message) return null;
  return (
    <div className="mb-5">
      <Alert tone="info">{message}</Alert>
    </div>
  );
}
