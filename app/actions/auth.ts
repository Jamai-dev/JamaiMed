"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getDb, type User } from "@/lib/db";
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

function findUser(identifier: Identifier): User | undefined {
  const column = identifier.kind === "email" ? "email" : "phone";
  return getDb().prepare(`SELECT * FROM users WHERE ${column} = ?`).get(identifier.value) as User | undefined;
}

// Connexion par email ou téléphone + mot de passe, avec verrouillage après échecs répétés.
export async function signIn(_prev: FormState, formData: FormData): Promise<FormState> {
  const identifier = parseIdentifier(String(formData.get("identifier") ?? ""));
  const password = String(formData.get("password") ?? "");
  if (!identifier || !password) {
    return { error: "Saisissez votre email ou téléphone, et votre mot de passe." };
  }
  if (password.length > MAX_PASSWORD_LENGTH) return { error: WRONG_CREDENTIALS };

  const user = findUser(identifier);
  // Same message and same response time whether the account exists or not,
  // to avoid revealing who is a member.
  if (!user) {
    verifyAgainstDummy(password);
    return { error: WRONG_CREDENTIALS };
  }

  const db = getDb();
  const now = Date.now();
  if (user.locked_until && user.locked_until > now) {
    return { error: lockedMessage(Math.ceil((user.locked_until - now) / 60_000)) };
  }

  if (!verifyPassword(password, user.password_hash)) {
    const attempts = user.failed_attempts + 1;
    if (attempts >= MAX_FAILED_ATTEMPTS) {
      db.prepare("UPDATE users SET failed_attempts = 0, locked_until = ? WHERE id = ?").run(
        now + LOCKOUT_MINUTES * 60_000,
        user.id,
      );
      return { error: lockedMessage(LOCKOUT_MINUTES) };
    }
    db.prepare("UPDATE users SET failed_attempts = ?, locked_until = NULL WHERE id = ?").run(attempts, user.id);
    return { error: WRONG_CREDENTIALS };
  }

  db.prepare("UPDATE users SET failed_attempts = 0, locked_until = NULL WHERE id = ?").run(user.id);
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

  const user = findUser(identifier);
  if (user) {
    const token = newToken();
    getDb()
      .prepare("INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES (?, ?, ?)")
      .run(hashToken(token), user.id, Date.now() + RESET_LINK_MINUTES * 60_000);

    // The site address comes from the APP_URL setting, never from the request:
    // request headers can be forged to send members a link to another site.
    // In development only, the local address is used when APP_URL is not set.
    const isDev = process.env.NODE_ENV !== "production";
    const appUrl = process.env.APP_URL ?? (isDev ? `http://${(await headers()).get("host")}` : undefined);
    if (!appUrl) {
      console.error("APP_URL n'est pas défini : impossible de créer le lien de réinitialisation.");
      return result;
    }
    const link = `${appUrl.replace(/\/$/, "")}/reinitialiser?token=${token}`;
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

  const db = getDb();
  const tokenHash = hashToken(token);
  const reset = db
    .prepare("SELECT user_id, expires_at, used_at FROM password_resets WHERE token_hash = ?")
    .get(tokenHash) as { user_id: number; expires_at: number; used_at: number | null } | undefined;
  if (!reset || reset.used_at || reset.expires_at < Date.now()) {
    return { error: "Ce lien a expiré ou a déjà été utilisé. Demandez-en un nouveau." };
  }

  db.prepare("UPDATE users SET password_hash = ?, failed_attempts = 0, locked_until = NULL WHERE id = ?").run(
    hashPassword(password),
    reset.user_id,
  );
  // This link, and any other link still pending for the account, can no longer be used.
  db.prepare("UPDATE password_resets SET used_at = ? WHERE user_id = ? AND used_at IS NULL").run(
    Date.now(),
    reset.user_id,
  );
  // Sign the account out everywhere: old sessions must not survive a password change.
  db.prepare("DELETE FROM sessions WHERE user_id = ?").run(reset.user_id);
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
