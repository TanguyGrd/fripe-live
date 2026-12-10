import Link from "next/link";
import { ChevronLeft } from "lucide-react";

/** En-tête de page (zone claire) avec retour optionnel. */
export function PageHeader({ title, back, children }: { title: string; back?: string; children?: React.ReactNode }) {
  return (
    <header className="pt-safe sticky top-0 z-30 bg-background/90 backdrop-blur-lg">
      <div className="mx-auto flex h-14 max-w-lg items-center gap-2 px-4">
        {back && (
          <Link href={back} aria-label="Retour" className="-ml-2 grid size-10 place-items-center rounded-full hover:bg-muted">
            <ChevronLeft className="size-6" />
          </Link>
        )}
        <h1 className="flex-1 truncate text-lg font-bold tracking-tight">{title}</h1>
        {children}
      </div>
    </header>
  );
}
