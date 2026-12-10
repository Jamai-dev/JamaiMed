import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { signOut } from "@/app/actions/auth";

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
        <form action={signOut} className="mt-8">
          <button
            type="submit"
            className="min-h-11 w-full rounded-lg border border-zinc-300 bg-white px-4 text-base font-semibold text-zinc-800 hover:bg-zinc-100"
          >
            Se déconnecter
          </button>
        </form>
      </div>
    </main>
  );
}

async function Greeting() {
  const session = await getSession();
  if (session.status === "expired") redirect("/connexion?info=inactivite");
  if (session.status !== "ok") redirect("/connexion");

  return (
    <h1 className="mt-2 text-2xl font-bold text-zinc-900">Bonjour, {session.user.first_name} 👋</h1>
  );
}
