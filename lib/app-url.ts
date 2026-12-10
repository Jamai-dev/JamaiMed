import "server-only";
import { headers } from "next/headers";

export const isDev = process.env.NODE_ENV !== "production";

// Public address of the site, used in links sent to members (password reset, email change).
// It comes from the APP_URL setting, never from the request: request headers can be forged
// to send members a link to another site. In development only, the local address is used
// when APP_URL is not set. Returns undefined in production when APP_URL is missing.
export async function getAppUrl(): Promise<string | undefined> {
  const url = process.env.APP_URL ?? (isDev ? `http://${(await headers()).get("host")}` : undefined);
  return url?.replace(/\/$/, "");
}
