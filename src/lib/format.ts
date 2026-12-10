const eur = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
const eurRound = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });

/** 2500 → « 25 € » ; 2550 → « 25,50 € » */
export function formatEUR(cents: number | null | undefined): string {
  const c = cents ?? 0;
  return c % 100 === 0 ? eurRound.format(c / 100) : eur.format(c / 100);
}

/** « 9 déc. à 18:30 » */
export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("fr-FR", {
    day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris",
  }).format(new Date(iso)).replace(",", " à");
}

/** « 1,2 k » pour les compteurs de spectateurs */
export function formatCount(n: number): string {
  return n >= 1000 ? `${(n / 1000).toFixed(1).replace(".", ",").replace(",0", "")} k` : String(n);
}
