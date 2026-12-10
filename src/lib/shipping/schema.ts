import { z } from "zod";

/**
 * Point relais renvoyé au checkout. ⚠️ En production, revérifiez l'identifiant auprès du
 * transporteur avant de générer l'étiquette (le client pourrait envoyer une adresse arbitraire).
 */
export const RelayPointSchema = z.object({
  provider: z.string().min(1).max(30),
  id: z.string().min(1).max(40),
  name: z.string().min(1).max(100),
  address: z.string().min(1).max(200),
  postal_code: z.string().regex(/^\d{5}$/, "Code postal invalide"),
  city: z.string().min(1).max(80),
  country: z.string().length(2),
  lat: z.number().optional(),
  lng: z.number().optional(),
  opening_hours: z.string().max(200).optional(),
  distance_m: z.number().optional(),
});
