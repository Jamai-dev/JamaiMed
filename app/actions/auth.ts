"use server";

import { redirect } from "next/navigation";
import { getAppUrl, isDev } from "@/lib/app-url";
import { USER_COLUMNS, get, run, transaction, type User } from "@/lib/db";
import { parseIdentifier, type Identifier } from "@/lib/auth/identifier";
import {
  MAX_PASSWORD_LENGTH,
  hashPassword,
  hashToken,
  newToken,
  verifyAgainstDummy,
  verifyPassword,
} from "@/lib/auth/password";
import { createSession, destroySession, getSession } from "@/lib/auth/session";
import { LOCKOUT_MINUTES, MAX_FAILED_ATTEMPTS, RESET_LINK_MINUTES } from "@/lib/auth/settings";

export type FormState = {
  error?: string;
  message?: string;
  // Reset link shown on screen instead of an email (development only).
  simulatedLink?: string;
};

const WRONG_CREDENTIALS = "Identifiant ou mot de passe incorrect.";

function lockedMessage(minutes: number) {
  return `Compte verrouillé après ${MAX_FAILED_ATTEMPTS} tentatives échouées. Réessayez dans ${minutes} min.`;
}

function findUser(identifier: Identifier): Promise<User | undefined> {
  const column = identifier.kind === "email" ? "email" : "phone";
  return get<User>(`SELECT ${USER_COLUMNS} FROM users u WHERE u.${column} = ?`, [identifier.value]);
}

// Connexion par email ou téléphone + mot de passe, avec verrouillage après échecs répétés.
export async function signIn(_prev: FormState, formData: FormData): Promise<FormState> {
  const identifier = parseIdentifier(String(formData.get("identifier") ?? ""));
  const password = String(formData.get("password") ?? "");
  if (!identifier || !password) {
    return { error: "Saisissez votre email ou téléphone, et votre mot de passe." };
  }
  if (password.length > MAX_PASSWORD_LENGTH) return { error: WRONG_CREDENTIALS };

  const user = await findUser(identifier);
  // Same message and same response time whether the account exists or not,
  // to avoid revealing who is a member.
  if (!user) {
    verifyAgainstDummy(password);
    return { error: WRONG_CREDENTIALS };
  }

  const now = Date.now();
  if (user.locked_until && user.locked_until > now) {
    return { error: lockedMessage(Math.ceil((user.locked_until - now) / 60_000)) };
  }

  if (!verifyPassword(password, user.password_hash)) {
    // Counted in a single database operation, so simultaneous attempts are all counted.
    // The 5th failure locks the account and resets the counter.
    const updated = await get<{ locked_until: number | null }>(
      `UPDATE users SET
         failed_attempts = CASE WHEN failed_attempts + 1 >= ? THEN 0 ELSE failed_attempts + 1 END,
         locked_until    = CASE WHEN failed_attempts + 1 >= ? THEN ? ELSE NULL END
       WHERE id = ? AND (locked_until IS NULL OR locked_until <= ?)
       RETURNING locked_until`,
      [MAX_FAILED_ATTEMPTS, MAX_FAILED_ATTEMPTS, now + LOCKOUT_MINUTES * 60_000, user.id, now],
    );
    // No row: another attempt locked the account in the meantime.
    if (!updated || updated.locked_until) return { error: lockedMessage(LOCKOUT_MINUTES) };
    return { error: WRONG_CREDENTIALS };
  }

  await run("UPDATE users SET failed_attempts = 0, locked_until = NULL WHERE id = ?", [user.id]);
  await createSession(user.id);
  redirect("/");
}

// Crée un lien de réinitialisation valable 30 min. La réponse est identique qu'un compte existe ou non.
// Pas d'envoi d'email ni de SMS dans cette version : le lien est affiché à l'écran en développement
// et écrit dans le terminal du serveur.
export async function requestPasswordReset(_prev: FormState, formData: FormData): Promise<FormState> {
  const identifier = parseIdentifier(String(formData.get("identifier") ?? ""));
  if (!identifier) return { error: "Saisissez un email ou un numéro de téléphone valide." };

  const channel = identifier.kind === "email" ? "par email" : "par SMS";
  const result: FormState = {
    message: `Si ce compte existe, un lien valable ${RESET_LINK_MINUTES} minutes a été envoyé ${channel}.`,
  };

  const user = await findUser(identifier);
  if (user) {
    const token = newToken();
    await run("INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES (?, ?, ?)", [
      hashToken(token),
      user.id,
      Date.now() + RESET_LINK_MINUTES * 60_000,
    ]);

    const appUrl = await getAppUrl();
    if (!appUrl) {
      console.error("APP_URL n'est pas défini : impossible de créer le lien de réinitialisation.");
      return result;
    }
    const link = `${appUrl}/reinitialiser?token=${token}`;
    console.log(`[Message simulé ${channel} pour ${identifier.value}] ${link}`);
    if (isDev) result.simulatedLink = link;
  }
  return result;
}

// Enregistre le nouveau mot de passe à partir du lien reçu.
export async function resetPassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const token = String(formData.get("token") ?? "");
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (password.length < 8) return { error: "Le mot de passe doit contenir au moins 8 caractères." };
  if (password.length > MAX_PASSWORD_LENGTH) {
    return { error: `Le mot de passe doit contenir au plus ${MAX_PASSWORD_LENGTH} caractères.` };
  }
  if (password !== confirm) return { error: "Les deux mots de passe ne sont pas identiques." };

  const passwordHash = hashPassword(password);
  const now = Date.now();
  const changed = await transaction(async (tx) => {
    // Uses up the link in one operation: if the same link is sent twice at once, only one succeeds.
    const reset = await get<{ user_id: number }>(
      `UPDATE password_resets SET used_at = ?
       WHERE token_hash = ? AND used_at IS NULL AND expires_at >= ?
       RETURNING user_id`,
      [now, hashToken(token), now],
      tx,
    );
    if (!reset) return false;
    await run("UPDATE users SET password_hash = ?, failed_attempts = 0, locked_until = NULL WHERE id = ?", [
      passwordHash,
      reset.user_id,
    ], tx);
    // Any other link still pending for the account can no longer be used.
    await run("UPDATE password_resets SET used_at = ? WHERE user_id = ? AND used_at IS NULL", [now, reset.user_id], tx);
    // Sign the account out everywhere: old sessions must not survive a password change.
    await run("DELETE FROM sessions WHERE user_id = ?", [reset.user_id], tx);
    return true;
  });
  if (!changed) return { error: "Ce lien a expiré ou a déjà été utilisé. Demandez-en un nouveau." };
  redirect("/connexion?info=mot-de-passe-modifie");
}

// Used both as a form action (receives FormData) and by the inactivity timer ("inactivite").
export async function signOut(reason?: unknown) {
  await destroySession();
  redirect(reason === "inactivite" ? "/connexion?info=inactivite" : "/connexion");
}

// Called by the browser while the member is active, so the server session stays open.
export async function keepSessionAlive(): Promise<boolean> {
  return (await getSession()).status === "ok";
}
