import Link from "next/link";

// Shown when the server refuses a page or an action to a member without the right role.
export default function Forbidden() {
  return (
    <main className="flex flex-1 items-start justify-center bg-zinc-50 px-4 py-12">
      <div className="w-full max-w-sm text-center">
        <p className="text-sm font-semibold uppercase tracking-widest text-emerald-800">Club de tennis</p>
        <h1 className="mt-2 text-2xl font-bold text-zinc-900">Accès refusé</h1>
        <p className="mt-3 text-base text-zinc-700">
          Votre rôle ne vous permet pas d&apos;accéder à cette page. Si vous pensez que c&apos;est une erreur,
          contactez un administrateur du club.
        </p>
        <Link
          href="/"
          className="mt-8 inline-flex min-h-11 items-center justify-center rounded-lg bg-emerald-800 px-4 text-base font-semibold text-white hover:bg-emerald-900"
        >
          Retour à l&apos;accueil
        </Link>
      </div>
    </main>
  );
}
