"use client";

import { Button } from "@/components/ui/button";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
      <span className="text-6xl">😵</span>
      <h1 className="text-xl font-bold">Oups, quelque chose s&apos;est mal passé</h1>
      <Button onClick={reset}>Réessayer</Button>
    </main>
  );
}
