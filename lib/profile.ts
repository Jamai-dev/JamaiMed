import "server-only";
import { getDb } from "@/lib/db";

// The new email address still waiting for confirmation, if its link has not expired.
export function getPendingEmail(userId: number): string | null {
  const row = getDb()
    .prepare(
      "SELECT new_email FROM email_changes WHERE user_id = ? AND used_at IS NULL AND expires_at > ? ORDER BY expires_at DESC",
    )
    .get(userId, Date.now()) as { new_email: string } | undefined;
  return row?.new_email ?? null;
}
