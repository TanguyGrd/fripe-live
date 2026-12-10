import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
      <span className="text-6xl">🧦</span>
      <h1 className="text-xl font-bold">Page introuvable</h1>
      <p className="text-sm text-muted-foreground">Ce live est peut-être terminé ou le lien est incorrect.</p>
      <Button asChild>
        <Link href="/">Retour à l&apos;accueil</Link>
      </Button>
    </main>
  );
}
