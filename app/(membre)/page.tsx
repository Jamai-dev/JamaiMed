import { Suspense } from "react";
import { requireUser } from "@/lib/auth/authorization";
import { ROLE_LABELS } from "@/lib/auth/roles";

// Espace personnel : visible seulement une fois connecté (le proxy renvoie sinon vers /connexion).
export default function Home() {
  return (
    <main className="flex flex-1 items-start justify-center bg-zinc-50 px-4 py-12">
      <div className="w-full max-w-sm">
        <p className="text-sm font-semibold uppercase tracking-widest text-emerald-800">Club de tennis</p>
        <Suspense fallback={<h1 className="mt-2 text-2xl font-bold text-zinc-900">Bonjour 👋</h1>}>
          <Greeting />
        </Suspense>
        <p className="mt-3 text-base text-zinc-700">
          Vous êtes connecté à votre espace personnel. La réservation des terrains et les défis arrivent bientôt.
        </p>
      </div>
    </main>
  );
}

async function Greeting() {
  const { user, roles } = await requireUser();
  return (
    <>
      <h1 className="mt-2 text-2xl font-bold text-zinc-900">Bonjour, {user.first_name} 👋</h1>
      <p className="mt-2 text-sm text-zinc-600">
        {roles.length > 1 ? "Vos rôles" : "Votre rôle"} :{" "}
        {roles.length ? roles.map((r) => ROLE_LABELS[r]).join(", ") : "aucun"}
      </p>
    </>
  );
}
