"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, Mail } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import { safeNext } from "@/lib/safe-redirect";

const AUTH_ERRORS: Record<string, string> = {
  "Invalid login credentials": "Email ou mot de passe incorrect.",
  "User already registered": "Un compte existe déjà avec cet email.",
  "Email not confirmed": "Confirme ton email avant de te connecter.",
};

/** Connexion / inscription : email + mot de passe ou Google. */
export function AuthForm({ mode }: { mode: "connexion" | "inscription" }) {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("suivant"));
  const [busy, setBusy] = useState<"email" | "google" | null>(null);
  const [sent, setSent] = useState(false);
  const isSignup = mode === "inscription";

  const callbackUrl = () => `${window.location.origin}/auth/callback?suivant=${encodeURIComponent(next)}`;

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email")).trim();
    const password = String(form.get("password"));
    const supabase = createClient();
    setBusy("email");

    const { data, error } = isSignup
      ? await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: callbackUrl(), data: { username: String(form.get("username") ?? "").toLowerCase() } },
        })
      : await supabase.auth.signInWithPassword({ email, password });
    setBusy(null);

    if (error) {
      toast.error(AUTH_ERRORS[error.message] ?? error.message);
      return;
    }
    if (isSignup && !data.session) {
      setSent(true); // confirmation par email activée
      return;
    }
    router.replace(next);
    router.refresh();
  }

  async function google() {
    setBusy("google");
    const { error } = await createClient().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: callbackUrl() },
    });
    if (error) {
      setBusy(null);
      toast.error("Connexion Google indisponible");
    }
  }

  if (sent) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl bg-accent p-6 text-center text-accent-foreground">
        <Mail className="size-8" />
        <p className="font-bold">Vérifie ta boîte mail</p>
        <p className="text-sm">Clique sur le lien reçu pour activer ton compte.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-center text-xl font-bold">{isSignup ? "Crée ton compte" : "Content de te revoir 👋"}</h1>

      <Button variant="outline" size="lg" onClick={google} disabled={busy !== null}>
        {busy === "google" ? <Loader2 className="animate-spin" /> : <GoogleIcon />}
        Continuer avec Google
      </Button>

      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" /> ou par email <span className="h-px flex-1 bg-border" />
      </div>

      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        {isSignup && (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="username">Pseudo</Label>
            <Input
              id="username"
              name="username"
              required
              minLength={3}
              maxLength={24}
              pattern="[a-zA-Z0-9_.]{3,24}"
              title="3 à 24 caractères : lettres, chiffres, _ ou ."
              autoComplete="username"
              placeholder="ex. lea.vintage"
            />
          </div>
        )}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" required autoComplete="email" placeholder="toi@exemple.fr" />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="password">Mot de passe</Label>
          <Input
            id="password"
            name="password"
            type="password"
            required
            minLength={isSignup ? 8 : 6}
            autoComplete={isSignup ? "new-password" : "current-password"}
          />
        </div>
        <Button type="submit" size="lg" disabled={busy !== null}>
          {busy === "email" && <Loader2 className="animate-spin" />}
          {isSignup ? "Créer mon compte" : "Se connecter"}
        </Button>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        {isSignup ? "Déjà inscrit·e ?" : "Pas encore de compte ?"}{" "}
        <Link
          href={`/${isSignup ? "connexion" : "inscription"}?suivant=${encodeURIComponent(next)}`}
          className="font-semibold text-primary"
        >
          {isSignup ? "Se connecter" : "S'inscrire"}
        </Link>
      </p>
      {isSignup && (
        <p className="text-center text-xs text-muted-foreground">
          En créant un compte, tu acceptes les conditions d&apos;utilisation. Une enchère gagnée vaut engagement d&apos;achat.
        </p>
      )}
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.7z" />
      <path fill="#34A853" d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.9-3c-1.1.7-2.4 1.2-4 1.2-3.1 0-5.7-2.1-6.7-4.9h-4v3.1A12 12 0 0 0 12 24z" />
      <path fill="#FBBC05" d="M5.3 14.4a7.2 7.2 0 0 1 0-4.7V6.6h-4a12 12 0 0 0 0 10.8l4-3z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1C6.3 6.9 8.9 4.8 12 4.8z" />
    </svg>
  );
}
