import Link from "next/link";
import { Home, Compass, Video, Package, User } from "lucide-react";
import { cn } from "@/lib/utils";

export type NavKey = "accueil" | "explorer" | "vendre" | "commandes" | "profil" | null;

const ITEMS = [
  { key: "accueil", href: "/", label: "Accueil", Icon: Home },
  { key: "explorer", href: "/explorer", label: "Explorer", Icon: Compass },
  { key: "vendre", href: "/vendeur", label: "Vendre", Icon: Video },
  { key: "commandes", href: "/commandes", label: "Commandes", Icon: Package },
  { key: "profil", href: "/profil", label: "Profil", Icon: User },
] as const;

/** Barre de navigation basse (sans hook : rendue aussi comme repli statique). */
export function NavBar({ active }: { active: NavKey }) {
  return (
    <nav
      aria-label="Navigation principale"
      className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t bg-background/90 backdrop-blur-lg"
    >
      <ul className="mx-auto grid h-16 max-w-lg grid-cols-5">
        {ITEMS.map(({ key, href, label, Icon }) => {
          const isActive = active === key;
          return (
            <li key={key}>
              <Link
                href={href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex h-full flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-muted-foreground transition-colors",
                  isActive && "text-foreground",
                )}
              >
                {key === "vendre" ? (
                  <span className="grid size-9 place-items-center rounded-2xl bg-secondary text-mint shadow-md">
                    <Icon className="size-5" />
                  </span>
                ) : (
                  <Icon className={cn("size-6", isActive && "text-primary")} strokeWidth={isActive ? 2.4 : 1.8} />
                )}
                {key !== "vendre" && label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
