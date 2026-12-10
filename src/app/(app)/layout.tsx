import { Suspense } from "react";
import { BottomNav } from "@/components/layout/BottomNav";
import { NavBar } from "@/components/layout/NavBar";

/** Zone claire (catalogue, commandes, profil, espace vendeur) avec la barre de navigation basse. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh pb-[calc(5rem+env(safe-area-inset-bottom))]">
      {children}
      <Suspense fallback={<NavBar active={null} />}>
        <BottomNav />
      </Suspense>
    </div>
  );
}
