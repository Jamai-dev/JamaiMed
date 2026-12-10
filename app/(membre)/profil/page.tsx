import type { Metadata } from "next";
import { Suspense } from "react";
import { getPendingEmail } from "@/lib/profile";
import { requireUser } from "@/lib/auth/authorization";
import { Avatar } from "@/app/components/Avatar";
import { PhotoForm } from "./PhotoForm";
import { EmailForm, PhoneForm } from "./ContactForms";

export const metadata: Metadata = { title: "Mon profil · Club de tennis" };

// US-003 · The member updates their photo, phone and email. Licence and ranking are read-only.
export default function ProfilPage() {
  return (
    <main className="flex-1 bg-zinc-50 px-4 py-8">
      <div className="mx-auto max-w-xl">
        <h1 className="text-2xl font-bold text-zinc-900">Mon profil</h1>
        <Suspense fallback={<p className="mt-6 text-zinc-600">Chargement…</p>}>
          <ProfileContent />
        </Suspense>
      </div>
    </main>
  );
}

const card = "mt-6 rounded-xl border border-zinc-200 bg-white p-5";
const cardTitle = "text-lg font-semibold text-zinc-900";

async function ProfileContent() {
  const { user } = await requireUser();
  const pendingEmail = await getPendingEmail(user.id);

  return (
    <>
      <section className={card}>
        <div className="flex items-center gap-4">
          <Avatar user={user} size={72} />
          <div>
            <h2 className={cardTitle}>
              {user.first_name} {user.last_name}
            </h2>
            <p className="text-sm text-zinc-600">Votre photo est visible par les membres du club.</p>
          </div>
        </div>
        <div className="mt-4">
          <PhotoForm hasPhoto={Boolean(user.photo_updated_at)} />
        </div>
      </section>

      <section className={card}>
        <h2 className={cardTitle}>Coordonnées</h2>
        <div className="mt-3 space-y-8">
          <PhoneForm phone={user.phone} />
          <EmailForm email={user.email} pendingEmail={pendingEmail} />
        </div>
      </section>

      <section className={card}>
        <h2 className={cardTitle}>Licence et classement</h2>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-base">
          <dt className="text-zinc-600">N° de licence</dt>
          <dd className="font-medium text-zinc-900">{user.license_number ?? "—"}</dd>
          <dt className="text-zinc-600">Classement</dt>
          <dd className="font-medium text-zinc-900">{user.ranking ?? "—"}</dd>
        </dl>
        <p className="mt-3 text-sm text-zinc-600">
          Ces informations ne sont modifiables que par un responsable du club.
        </p>
      </section>
    </>
  );
}
