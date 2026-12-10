"use server";

import { refresh } from "next/cache";
import { getAppUrl, isDev } from "@/lib/app-url";
import { getDb } from "@/lib/db";
import { requireUser } from "@/lib/auth/authorization";
import { normalizePhone, parseIdentifier } from "@/lib/auth/identifier";
import { hashToken, newToken } from "@/lib/auth/password";

// US-003 · A member updates their own profile. Every action reads the member from the
// session: it is impossible to change someone else's profile. Licence number and ranking
// are never read from the form, so a member cannot change them (club officials only, epic E1).

export type ProfileFormState = { error?: string; message?: string; simulatedLink?: string };

const EMAIL_LINK_HOURS = 24;
const MAX_PHOTO_BYTES = 200_000; // after resizing in the browser to 256×256, a JPEG is ~20-40 KB

export async function updatePhone(_prev: ProfileFormState, formData: FormData): Promise<ProfileFormState> {
  const { user } = await requireUser();
  const raw = String(formData.get("phone") ?? "").slice(0, 40).trim();

  const phone = raw ? normalizePhone(raw) : null;
  if (raw && !phone) return { error: "Numéro invalide. Exemple : 06 12 34 56 78 ou +212 6 12 34 56 78." };
  if (phone === user.phone) return { message: "Aucun changement." };

  const db = getDb();
  if (phone) {
    const taken = db.prepare("SELECT 1 FROM users WHERE phone = ? AND id <> ?").get(phone, user.id);
    if (taken) return { error: "Ce numéro est déjà utilisé par un autre membre." };
  }
  db.prepare("UPDATE users SET phone = ? WHERE id = ?").run(phone, user.id);
  refresh();
  return { message: phone ? "Téléphone enregistré." : "Téléphone supprimé." };
}

// The new address is only used once the member opens the link sent to it.
// Until then, the current address keeps working.
export async function requestEmailChange(_prev: ProfileFormState, formData: FormData): Promise<ProfileFormState> {
  const { user } = await requireUser();
  const identifier = parseIdentifier(String(formData.get("email") ?? ""));
  if (!identifier || identifier.kind !== "email") return { error: "Adresse email invalide." };
  const newEmail = identifier.value;
  if (newEmail === user.email) return { error: "C'est déjà votre adresse actuelle." };

  const db = getDb();
  if (db.prepare("SELECT 1 FROM users WHERE email = ?").get(newEmail)) {
    return { error: "Cette adresse est déjà utilisée par un autre compte." };
  }

  const appUrl = await getAppUrl();
  if (!appUrl) {
    console.error("APP_URL n'est pas défini : impossible de créer le lien de validation d'email.");
    return { error: "Le changement d'email est indisponible pour le moment." };
  }

  // A new request replaces any earlier link still pending.
  const now = Date.now();
  db.prepare("UPDATE email_changes SET used_at = ? WHERE user_id = ? AND used_at IS NULL").run(now, user.id);
  const token = newToken();
  db.prepare("INSERT INTO email_changes (token_hash, user_id, new_email, expires_at) VALUES (?, ?, ?, ?)").run(
    hashToken(token),
    user.id,
    newEmail,
    now + EMAIL_LINK_HOURS * 3_600_000,
  );

  const link = `${appUrl}/confirmer-email?token=${token}`;
  console.log(`[Message simulé par email pour ${newEmail}] ${link}`);
  refresh();
  return {
    message: `Un lien de validation valable ${EMAIL_LINK_HOURS} h a été envoyé à ${newEmail}. Votre adresse actuelle reste valable jusqu'à la confirmation.`,
    simulatedLink: isDev ? link : undefined,
  };
}

// Opened from the link. Works whether or not the member is signed in: the one-time link is the proof.
export async function confirmEmailChange(_prev: ProfileFormState, formData: FormData): Promise<ProfileFormState> {
  const tokenHash = hashToken(String(formData.get("token") ?? ""));
  const db = getDb();
  const change = db
    .prepare("SELECT user_id, new_email, expires_at, used_at FROM email_changes WHERE token_hash = ?")
    .get(tokenHash) as { user_id: number; new_email: string; expires_at: number; used_at: number | null } | undefined;
  if (!change || change.used_at || change.expires_at < Date.now()) {
    return { error: "Ce lien a expiré ou a déjà été utilisé. Refaites la demande depuis votre profil." };
  }
  if (db.prepare("SELECT 1 FROM users WHERE email = ? AND id <> ?").get(change.new_email, change.user_id)) {
    return { error: "Cette adresse est désormais utilisée par un autre compte." };
  }

  const now = Date.now();
  db.prepare("UPDATE users SET email = ? WHERE id = ?").run(change.new_email, change.user_id);
  db.prepare("UPDATE email_changes SET used_at = ? WHERE user_id = ? AND used_at IS NULL").run(now, change.user_id);
  // Password reset links still pending were sent to the old address: they can no longer be used.
  db.prepare("UPDATE password_resets SET used_at = ? WHERE user_id = ? AND used_at IS NULL").run(now, change.user_id);
  return { message: `Adresse confirmée : vous vous connectez désormais avec ${change.new_email}.` };
}

// The browser sends the photo already resized to 256×256 JPEG, as a "data:" text.
export async function updatePhoto(_prev: ProfileFormState, formData: FormData): Promise<ProfileFormState> {
  const { user } = await requireUser();
  const dataUrl = String(formData.get("photo") ?? "");
  const prefix = "data:image/jpeg;base64,";
  if (!dataUrl.startsWith(prefix)) return { error: "Choisissez d'abord une image." };

  const bytes = Buffer.from(dataUrl.slice(prefix.length), "base64");
  const isJpeg = bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (!isJpeg) return { error: "Image illisible. Essayez avec une autre photo." };
  if (bytes.length > MAX_PHOTO_BYTES) return { error: "Image trop lourde." };

  getDb().prepare("UPDATE users SET photo = ?, photo_updated_at = ? WHERE id = ?").run(bytes, Date.now(), user.id);
  refresh();
  return { message: "Photo enregistrée." };
}

export async function deletePhoto(): Promise<ProfileFormState> {
  const { user } = await requireUser();
  getDb().prepare("UPDATE users SET photo = NULL, photo_updated_at = NULL WHERE id = ?").run(user.id);
  refresh();
  return { message: "Photo supprimée." };
}
