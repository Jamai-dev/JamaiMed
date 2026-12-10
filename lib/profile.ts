import "server-only";
import { get } from "@/lib/db";

// The new email address still waiting for confirmation, if its link has not expired.
export async function getPendingEmail(userId: number): Promise<string | null> {
  const row = await get<{ new_email: string }>(
    "SELECT new_email FROM email_changes WHERE user_id = ? AND used_at IS NULL AND expires_at > ? ORDER BY expires_at DESC",
    [userId, Date.now()],
  );
  return row?.new_email ?? null;
}
