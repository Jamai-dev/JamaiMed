import { getDb } from "@/lib/db";
import { getSession } from "@/lib/auth/session";

// US-003 · Serves a member's photo, to signed-in members only.
export async function GET(_request: Request, ctx: RouteContext<"/photos/[id]">) {
  const session = await getSession();
  if (session.status !== "ok") return new Response("Non connecté", { status: 401 });

  const { id } = await ctx.params;
  const row = getDb().prepare("SELECT photo FROM users WHERE id = ?").get(Number(id)) as
    | { photo: Uint8Array | null }
    | undefined;
  if (!row?.photo) return new Response("Pas de photo", { status: 404 });

  return new Response(Buffer.from(row.photo), {
    headers: {
      "Content-Type": "image/jpeg",
      // Private to the member's browser, and kept only 5 minutes (shared computers at the club).
      // The ?v= in the address changes with each new photo.
      "Cache-Control": "private, max-age=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
