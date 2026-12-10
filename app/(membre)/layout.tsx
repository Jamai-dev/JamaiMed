import { Suspense } from "react";
import { AppHeader, AppHeaderPlaceholder } from "@/app/components/AppHeader";

// Pages of the members' space: they share the menu, which depends on the member's roles.
export default function MembreLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <Suspense fallback={<AppHeaderPlaceholder />}>
        <AppHeader />
      </Suspense>
      {children}
    </>
  );
}
