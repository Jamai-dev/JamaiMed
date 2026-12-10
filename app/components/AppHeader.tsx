import Link from "next/link";
import { signOut } from "@/app/actions/auth";
import { requireUser } from "@/lib/auth/authorization";
import type { Role } from "@/lib/auth/roles";
import { Avatar } from "./Avatar";

// Menu links, each with the roles allowed to see it. The server refuses these
// pages to other members anyway: hiding a link is only for comfort.
const LINKS: { href: string; label: string; roles?: Role[] }[] = [
  { href: "/", label: "Accueil" },
  { href: "/club/utilisateurs", label: "Club · Utilisateurs", roles: ["administrateur"] },
];

export async function AppHeader() {
  const { user, roles } = await requireUser();
  const visible = LINKS.filter((link) => !link.roles || link.roles.some((r) => roles.includes(r)));

  return (
    <header className="border-b border-zinc-200 bg-white">
      <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2">
        <nav aria-label="Menu principal" className="flex flex-1 flex-wrap gap-x-1">
          {visible.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="inline-flex min-h-11 items-center rounded-lg px-3 text-base font-medium text-zinc-800 hover:bg-zinc-100"
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <Link
          href="/profil"
          className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-medium text-zinc-800 hover:bg-zinc-100"
        >
          <Avatar user={user} size={32} />
          Mon profil
        </Link>
        <form action={signOut}>
          <button
            type="submit"
            className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-zinc-700 underline hover:bg-zinc-100"
          >
            Se déconnecter
          </button>
        </form>
      </div>
    </header>
  );
}

export function AppHeaderPlaceholder() {
  return <div className="h-[61px] border-b border-zinc-200 bg-white" aria-hidden />;
}
