"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getUser } from "@/lib/supabase/server";
import { CATEGORIES } from "@/lib/domain/categories";

export type NewLiveState = { error?: string } | null;

const Schema = z.object({
  title: z.string().trim().min(3, "Titre trop court (3 caractères min.)").max(80),
  description: z.string().trim().max(500).optional(),
  category: z.enum(CATEGORIES.map((c) => c.value) as [string, ...string[]]),
  dominant_size: z.string().regex(/^(top|bottom|shoes|accessory):[A-Z0-9]+$/).optional(),
  scheduled_at: z.iso.datetime({ offset: true }).optional(),
});

/** Création d'un live (la RLS impose un compte vendeur actif). */
export async function createLive(_prev: NewLiveState, formData: FormData): Promise<NewLiveState> {
  const { supabase, user } = await getUser();
  if (!user) redirect("/connexion?suivant=/vendeur/lives/nouveau");

  const value = (k: string) => {
    const v = formData.get(k);
    return typeof v === "string" && v.trim() !== "" ? v : undefined;
  };
  const parsed = Schema.safeParse({
    title: value("title"),
    description: value("description"),
    category: value("category") ?? "autre",
    dominant_size: value("dominant_size"),
    scheduled_at: formData.get("when") === "later" ? value("scheduled_at") : undefined,
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Formulaire invalide" };
  if (parsed.data.scheduled_at && Date.parse(parsed.data.scheduled_at) < Date.now() - 60_000) {
    return { error: "La date doit être dans le futur" };
  }

  const { data, error } = await supabase
    .from("lives")
    .insert({
      title: parsed.data.title,
      description: parsed.data.description ?? null,
      category: parsed.data.category as (typeof CATEGORIES)[number]["value"],
      dominant_size: parsed.data.dominant_size ?? null,
      size_tags: parsed.data.dominant_size ? [parsed.data.dominant_size] : [],
      scheduled_at: parsed.data.scheduled_at ?? new Date().toISOString(),
    })
    .select("id")
    .single();
  if (error) {
    return { error: error.message.includes("row-level security") ? "Active d'abord ton compte vendeur" : "Création impossible, réessaie." };
  }
  redirect(`/live/${data.id}`);
}
