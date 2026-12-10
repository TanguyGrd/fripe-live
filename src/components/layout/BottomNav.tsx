"use client";

import { usePathname } from "next/navigation";
import { NavBar, type NavKey } from "@/components/layout/NavBar";

function activeKey(pathname: string): NavKey {
  if (pathname === "/") return "accueil";
  if (pathname.startsWith("/explorer")) return "explorer";
  if (pathname.startsWith("/vendeur")) return "vendre";
  if (pathname.startsWith("/commandes")) return "commandes";
  if (pathname.startsWith("/profil")) return "profil";
  return null;
}

export function BottomNav() {
  return <NavBar active={activeKey(usePathname())} />;
}
