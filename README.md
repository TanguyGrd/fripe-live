# Fripe Live — la seconde main en direct

PWA mobile-first de **vente de vêtements de seconde main en live** :

- enchères de 30 s avec anti-sniping (+5 s) ;
- prix fixes en 1 clic ;
- chat en temps réel ;
- panier groupé par live, avec un seul frais de port ;
- paiement séquestré via Stripe Connect et commission de 8 % ;
- livraison en point relais.

> « Fripe Live » est un nom de code. Changez-le avec `NEXT_PUBLIC_APP_NAME`.

| Domaine | Choix |
|---|---|
| Front | Next.js 16 (App Router, Cache Components), TypeScript, Tailwind CSS 4, composants style shadcn/ui, Lucide |
| Données | Supabase : Postgres + RLS, Auth email et Google, Realtime Broadcast privé, Storage, pg_cron |
| Vidéo | LiveKit (WebRTC, moins de 500 ms de latence). **Mode démo** sans clés : webcam locale |
| Paiement | Stripe Connect (comptes Express), séparation paiement / virement, séquestre jusqu'à réception |
| Livraison | Adaptateur `ShippingProvider` : mock, Mondial Relay, Boxtal |

---

## 1. Démarrage local (mode démo, aucune clé requise)

Prérequis : Node 20 ou plus, Docker, et éventuellement `psql` pour les tests SQL.

```bash
npm install
```

```bash
cp .env.example .env.local
```

```bash
npm run db:start
```

`npm run db:start` lance le Supabase local (Postgres, Auth, Realtime, Storage) dans Docker et affiche l'URL et les clés. Copiez-les dans `.env.local` :

- `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_…`
- `SUPABASE_SECRET_KEY=sb_secret_…`

Appliquez ensuite les 5 migrations et les données de démo :

```bash
npm run db:reset
```

```bash
npm run dev
```

Ouvrez <http://localhost:3000>, idéalement en vue mobile dans les outils de développement.

**Comptes de démo** (mot de passe `fripelive`) :

| Compte | Rôle |
|---|---|
| `lea@fripe.test` | Vendeuse, live « Vestes workwear » en cours |
| `nico@fripe.test` | Vendeur, live « Sneakers » en cours |
| `claire@fripe.test` | Vendeuse, live programmé |
| `acheteur@fripe.test` | Acheteur : carte de démo, tailles favorites et point relais déjà enregistrés |

**Ce qui est simulé en mode démo :**

- **Vidéo** : le vendeur voit sa webcam, les spectateurs voient une scène animée.
- **Paiement** : carte fictive, commande payée sans débit, fonds « débloqués » sans virement.
- **Onboarding vendeur** : activation immédiate.
- **Points relais et étiquettes** : générés par le transporteur `mock`.

Tout le reste est réel : enchères, verrous SQL, anti-sniping, chat Realtime, panier groupé, machine à états des commandes.

> Les paiements simulés ne sont actifs **qu'en développement**. En production, ils exigent `ALLOW_DEMO_PAYMENTS=true` (démo publique uniquement) et se coupent dès que `STRIPE_SECRET_KEY` est renseignée.

### Tests

```bash
npm run db:test
```

Lance `supabase/tests/auction.test.sql` : 42 assertions sur les enchères, l'anti-sniping, le panier unique, la RLS, l'anti-flood du chat et les transitions de commande. Tout s'exécute dans une transaction annulée.

```bash
npm run typecheck
```

```bash
npm run lint
```

```bash
npm run build
```

### Tâches planifiées en local (facultatif)

`pg_cron` tourne dans le Postgres local. La clôture des enchères toutes les 2 s fonctionne sans configuration. Les jobs qui appellent l'application (`/api/cron/*`) ont besoin de deux secrets **Vault**. Exécutez ceci dans `psql` ou dans Studio :

```sql
select vault.create_secret('http://host.docker.internal:3000', 'app_url');  -- Linux : http://172.17.0.1:3000
select vault.create_secret('dev-cron-secret', 'cron_secret');               -- = CRON_SECRET de .env.local
```

Vous pouvez aussi appeler une route à la main :

```bash
curl -X POST -H "Authorization: Bearer dev-cron-secret" http://localhost:3000/api/cron/release-funds
```

---

## 2. Activer les vrais services en local

### Stripe Connect (mode test)

1. Dans le [tableau de bord Stripe](https://dashboard.stripe.com/test/apikeys), récupérez `pk_test_…` et `sk_test_…`. Renseignez `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` et `STRIPE_SECRET_KEY`.
2. Activez **Connect**, renseignez le profil de plateforme (marketplace, France) et la marque affichée lors de l'onboarding.
3. Relayez les webhooks vers votre poste :

   ```bash
   stripe listen --forward-to localhost:3000/api/stripe/webhook --forward-connect-to localhost:3000/api/stripe/webhook
   ```

   Copiez le `whsec_…` affiché dans `STRIPE_WEBHOOK_SECRET`.
4. Cartes de test :

   | Carte | Effet |
   |---|---|
   | `4242 4242 4242 4242` | Paiement accepté |
   | `4000 0027 6000 3184` | Authentification 3-D Secure demandée |
   | `4000 0000 0000 0002` | Carte refusée |

   N'importe quelle date future et n'importe quel CVC conviennent.
5. Onboarding vendeur : **Profil → Devenir vendeur**. En mode test, Stripe propose de pré-remplir des informations fictives.

**Cycle de l'argent :**

1. Pendant le live, l'acheteur enregistre une fois sa carte (SetupIntent, authentification forte unique).
2. À la fin du live, il paie tout le panier en une seule fois. Un PaymentIntent unique encaisse le montant sur le compte de la **plateforme**, avec `transfer_group = id de commande`.
3. L'argent reste sur le compte de la plateforme : c'est le séquestre.
4. À la réception, l'acheteur clique « Tout est OK ». Sans réponse de sa part, le déblocage se fait automatiquement 48 h après la livraison ou 10 j après l'expédition.
5. Un Transfer de **(articles − 8 %)** part alors vers le compte Connect du vendeur, avec `source_transaction` = le paiement.
6. Les frais de port restent à la plateforme, qui paie l'étiquette.

Si l'acheteur ne paie pas dans les 24 h, sa carte enregistrée est débitée automatiquement (route `expire-carts`). Sans carte ou sans point relais, la commande est annulée.

### LiveKit (vidéo réelle)

1. Créez un projet sur [LiveKit Cloud](https://cloud.livekit.io). Renseignez `NEXT_PUBLIC_LIVEKIT_URL` (`wss://….livekit.cloud`), `LIVEKIT_API_KEY` et `LIVEKIT_API_SECRET`.
2. Dans **Settings → Webhooks**, ajoutez `https://<votre-domaine>/api/livekit/webhook`. Ce webhook sert au compteur de spectateurs et à la fin automatique du live quand la salle se ferme.

### Connexion Google

1. Dans Google Cloud Console, allez dans **APIs & Services → Identifiants** et créez un **ID client OAuth** de type « Application Web ».
   - URI de redirection autorisée (production) : `https://<ref-projet>.supabase.co/auth/v1/callback`.
   - En local : `http://127.0.0.1:54321/auth/v1/callback`.
2. En production, dans Supabase, ouvrez **Authentication → Sign In / Providers → Google** et collez l'ID client et le secret.
3. En local :
   - passez `auth.external.google.enabled` à `true` dans `supabase/config.jsonc` ;
   - exportez `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID` et `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET` ;
   - relancez avec `npx supabase stop` puis `npm run db:start`.

### Notifications push (« Me rappeler »)

```bash
npx web-push generate-vapid-keys
```

Renseignez `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` et `VAPID_SUBJECT` (`mailto:…`).

- Le service worker n'est enregistré qu'en production (`npm run build && npm start`).
- Sur iPhone, les notifications ne fonctionnent que si la PWA est **ajoutée à l'écran d'accueil**.

---

## 3. Variables d'environnement

Toutes les variables sont listées et commentées dans [`.env.example`](.env.example). Ne versionnez **jamais** `.env.local`.

| Variable | Rôle | Obligatoire en prod |
|---|---|---|
| `NEXT_PUBLIC_APP_NAME`, `NEXT_PUBLIC_APP_URL` | Nom affiché, URL publique (retours Stripe, liens) | ✅ |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Client Supabase | ✅ |
| `SUPABASE_SECRET_KEY` | Clé serveur (webhooks, cron, paiements). Ne doit **jamais** être exposée au client | ✅ |
| `NEXT_PUBLIC_LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` | Vidéo. Vide = mode démo | ✅ |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `STRIPE_SECRET_KEY` | Paiements | ✅ |
| `STRIPE_WEBHOOK_SECRET` | Endpoint « votre compte » | ✅ |
| `STRIPE_CONNECT_WEBHOOK_SECRET` | Endpoint « comptes connectés » (`account.updated`) | ✅ |
| `ALLOW_DEMO_PAYMENTS` | `true` uniquement pour une démo publique **sans** Stripe | ❌ |
| `SHIPPING_PROVIDER` | `mock` (défaut), `mondial_relay` ou `boxtal`, avec leurs clés | ✅ |
| `SHIPPING_WEBHOOK_SECRET` | Événements transporteur (`/api/shipping/webhook`) | selon transporteur |
| `CRON_SECRET` | Protège `/api/cron/*`. Même valeur que le secret Vault `cron_secret` | ✅ |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Web Push | recommandé |

---

## 4. Mise en production (Supabase + Vercel)

### 4.1 Supabase

1. Créez un projet dans une région européenne (Paris `eu-west-3` ou Francfort).
2. Appliquez les migrations, **sans le seed** :

   ```bash
   npx supabase login
   ```

   ```bash
   npx supabase link --project-ref <ref-projet>
   ```

   ```bash
   npx supabase db push
   ```

3. Dans l'éditeur SQL, créez les secrets Vault utilisés par `pg_cron` :

   ```sql
   select vault.create_secret('https://<votre-domaine>', 'app_url');
   select vault.create_secret('<même valeur que CRON_SECRET>', 'cron_secret');
   ```

4. Dans **Authentication → URL Configuration** :
   - Site URL : `https://<votre-domaine>` ;
   - Redirect URLs : `https://<votre-domaine>/auth/callback`.
5. Vérifiez que les 6 tâches planifiées existent :

   ```sql
   select jobname, schedule from cron.job;
   ```

### 4.2 Vercel

1. Importez le dépôt GitHub dans Vercel. Le framework Next.js est détecté automatiquement.
2. Renseignez toutes les variables de la section 3 pour l'environnement **Production**, et éventuellement **Preview** avec les clés de test.
3. Déployez, puis ajoutez votre domaine et reportez-le dans `NEXT_PUBLIC_APP_URL` et dans le secret Vault `app_url`.

### 4.3 Webhooks

**Stripe**, dans **Développeurs → Webhooks**, créez deux endpoints vers `https://<votre-domaine>/api/stripe/webhook` :

| Endpoint | Événements | Variable du secret |
|---|---|---|
| « Votre compte » | `payment_intent.succeeded`, `payment_intent.payment_failed`, `setup_intent.succeeded`, `charge.dispute.created`, `charge.refunded` | `STRIPE_WEBHOOK_SECRET` |
| « Comptes connectés » | `account.updated` | `STRIPE_CONNECT_WEBHOOK_SECRET` |

**LiveKit** : `https://<votre-domaine>/api/livekit/webhook`.

Le webhook Stripe est **idempotent**. Chaque événement est journalisé dans `stripe_events`, et un événement déjà traité est ignoré. Toutes les transitions de commande sont conditionnelles, donc un rejeu ne produit jamais de double paiement ni de double virement.

### 4.4 Avant d'encaisser de l'argent réel

- **Vercel Hobby** est réservé à un usage non commercial. Passez au plan **Pro** pour le lancement.
- **Supabase Free** : quotas Realtime limités et mise en pause après une semaine d'inactivité. Prévoyez le plan **Pro**.
- **Frais Stripe** : dans ce modèle, c'est la plateforme qui les paie (paiement + Connect). Vérifiez sur la grille tarifaire en vigueur que les 8 % les couvrent.
- **Obligations légales** :
  - CGU/CGV de marketplace : une enchère gagnée vaut engagement d'achat, et il faut préciser le droit de rétractation entre particuliers ou avec des professionnels ;
  - mentions légales ;
  - **DAC7** : déclaration annuelle des revenus des vendeurs ;
  - **DSA** : signalement de contenus, traçabilité des vendeurs professionnels ;
  - **RGPD** : registre, politique de confidentialité, durée de conservation des vidéos et du chat.
- **Transporteur** : implémentez l'adaptateur Mondial Relay ou Boxtal (`src/lib/shipping/*.ts`) avec votre contrat. Revérifiez le point relais côté serveur avant de générer l'étiquette.
- **Litiges** : prévoyez un back-office pour arbitrer. Il faudra rembourser l'acheteur ou débloquer le vendeur, et annuler un Transfer déjà versé (`stripe.transfers.createReversal`).

---

## 5. Architecture

```
PWA Next.js (Vercel)                             Supabase
┌───────────────────────────────┐  RPC / REST   ┌───────────────────────────────────┐
│ Accueil · Profil · Commandes  │──────────────▶│ Postgres + RLS + GRANT par colonne │
│ LiveRoom 9:16                 │               │ place_bid / buy_now (verrous)      │
│  ├ chat · enchères · panier   │◀─ Broadcast ──│ triggers → « live:<id> », « user:<id> » │
│  └ LiveKit ── WebRTC ──┐      │   (privé)     │ pg_cron 2 s → clôture des enchères │
│ Route Handlers         │      │               └───────────────────────────────────┘
│  ├ /api/livekit/*  ────┴──────┼──▶ LiveKit Cloud
│  ├ /api/stripe/*   ───────────┼──▶ Stripe Connect (séquestre, Transfer −8 %)
│  ├ /api/shipping/* ───────────┼──▶ Mondial Relay / Boxtal (adaptateur)
│  └ /api/cron/*  ◀── pg_net (Supabase) ── release-funds · expire-carts · live-reminders
└───────────────────────────────┘
```

**Sécurité :**

- **Aucune écriture d'argent ou d'enchère côté client.** Les clients n'appellent que des fonctions SQL `SECURITY DEFINER`, qui verrouillent la ligne et lisent l'heure du serveur.
- Les écritures directes sont limitées à des colonnes précises, et la RLS est active sur toutes les tables.
- **Canaux temps réel privés** : seuls les triggers SQL émettent. Un client ne peut ni simuler une enchère ni écouter le panier d'un autre.
- **Données sensibles** dans `profiles_private`, lisibles par leur seul propriétaire : identifiants Stripe, point relais, tailles.
- Routes cron protégées par `CRON_SECRET` (comparaison à temps constant). Webhooks protégés par signature Stripe, signature LiveKit et secret transporteur.

### Arborescence

```
supabase/
  migrations/                 01 schéma · 02 fonctions et triggers · 03 RLS · 04 realtime et storage · 05 cron
  seed.sql                    données de démo (local uniquement)
  tests/auction.test.sql      42 assertions
src/
  app/
    (app)/                    zone claire + barre de navigation basse
      page.tsx                accueil : filtres, lives en cours, lives programmés
      explorer/  profil/  profil/ma-taille/  u/[username]/
      commandes/  commandes/[id]/  commandes/[id]/paiement/
      vendeur/  vendeur/devenir-vendeur/  vendeur/lives/nouveau/  vendeur/commandes/[id]/
    (auth)/connexion/  (auth)/inscription/  auth/callback/
    live/[id]/                salle de live (sombre, plein écran 9:16)
    api/
      livekit/{token,webhook}
      stripe/{setup-intent,checkout,webhook,connect/onboarding,connect/dashboard}
      orders/[id]/{confirm,ship,label,dispute}
      shipping/{relay-points,label-demo,webhook}
      push/subscribe
      cron/{release-funds,expire-carts,live-reminders}
  components/
    live/  feed/  orders/  checkout/  seller/  profile/  layout/  ui/
  hooks/                      useRealtimeTopic, useServerClock, useCountdown
  lib/
    supabase/  stripe/  livekit/  shipping/  orders/  push/  domain/
  types/                      database.types.ts (généré) + surcouche database.ts
```

### Prochaines étapes suggérées

- Implémenter les adaptateurs Mondial Relay et Boxtal.
- E-mails transactionnels : confirmation de commande, panier à payer, colis expédié.
- Back-office de modération et de litiges, signalement de contenus (DSA).
- Upload de la photo de couverture d'un live, édition du profil et de l'avatar.
- Tests de bout en bout (Playwright) dans la CI, sur le scénario live → enchère → paiement → réception.
