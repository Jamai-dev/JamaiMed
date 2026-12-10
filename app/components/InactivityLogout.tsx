"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { keepSessionAlive, signOut } from "@/app/actions/auth";

const LIMIT_MS = Number(process.env.NEXT_PUBLIC_INACTIVITY_MINUTES ?? 30) * 60_000;
const STORAGE_KEY = "club:last-activity";
const PING_EVERY_MS = 60_000;
// Pages without a session: the timer is reset there instead of checked.
const PUBLIC_PATHS = ["/connexion", "/mot-de-passe-oublie", "/reinitialiser", "/confirmer-email"];
const ACTIVITY_EVENTS = ["pointerdown", "pointermove", "keydown", "scroll", "touchstart"] as const;

// Signs the member out after 30 minutes without any click, key press or scroll.
// While the member is active, the server session is kept open (at most one call per minute);
// the server also closes the session on its own after 30 minutes without requests.
export function InactivityLogout() {
  const pathname = usePathname();
  const signingOut = useRef(false);

  useEffect(() => {
    const isPublic = PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
    let lastWrite = 0;
    let lastPing = Date.now();

    const logout = () => {
      if (signingOut.current) return;
      signingOut.current = true;
      localStorage.removeItem(STORAGE_KEY);
      void signOut("inactivite");
    };

    const markActive = () => {
      const now = Date.now();
      if (now - lastWrite >= 10_000) {
        lastWrite = now;
        localStorage.setItem(STORAGE_KEY, String(now));
      }
      if (!isPublic && now - lastPing >= PING_EVERY_MS) {
        lastPing = now;
        void keepSessionAlive().then((alive) => {
          if (!alive) logout();
        });
      }
    };

    const checkIdle = () => {
      if (isPublic) return;
      const last = Number(localStorage.getItem(STORAGE_KEY) ?? 0);
      if (last && Date.now() - last > LIMIT_MS) logout();
    };

    if (isPublic || !localStorage.getItem(STORAGE_KEY)) {
      localStorage.setItem(STORAGE_KEY, String(Date.now()));
    }
    checkIdle();

    ACTIVITY_EVENTS.forEach((e) => window.addEventListener(e, markActive, { passive: true }));
    document.addEventListener("visibilitychange", checkIdle);
    const timer = window.setInterval(checkIdle, 15_000);

    return () => {
      ACTIVITY_EVENTS.forEach((e) => window.removeEventListener(e, markActive));
      document.removeEventListener("visibilitychange", checkIdle);
      window.clearInterval(timer);
    };
  }, [pathname]);

  return null;
}
