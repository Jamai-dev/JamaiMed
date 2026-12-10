import type { Metadata } from "next";
import { AuthShell } from "@/app/components/ui";
import { ForgotForm } from "./ForgotForm";

export const metadata: Metadata = { title: "Mot de passe oublié · Club de tennis" };

export default function MotDePasseOubliePage() {
  return (
    <AuthShell title="Mot de passe oublié">
      <ForgotForm />
    </AuthShell>
  );
}
