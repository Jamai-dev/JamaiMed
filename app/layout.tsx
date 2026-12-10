import type { Metadata } from "next";
import { InactivityLogout } from "./components/InactivityLogout";
import "./globals.css";

export const metadata: Metadata = {
  title: "Club de tennis",
  description: "Joueurs, réservation des terrains et défis mensuels du club",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className="h-full antialiased">
      <body className="min-h-full flex flex-col font-sans">
        <InactivityLogout />
        {children}
      </body>
    </html>
  );
}
