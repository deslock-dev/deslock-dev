# Deslock — site

Next.js 16 (App Router, standalone output), React 19, HeroUI, Tailwind CSS 4, en français et en anglais.

- **Collections** (jeux vidéo, animes, mangas, séries, films), avec les statistiques, le Top 5 et « En ce moment » de la page À propos, plus le **blog** et la **galerie** : depuis Directus, interrogé **uniquement côté serveur**. Une collection Directus par catégorie, gérées dans `/admin` ou dans Directus. Création des collections et des droits : [`directus/README.md`](directus/README.md).
- Textes de l'interface, bio, genres favoris et plateformes : `locales/fr.json` et `locales/en.json`.

## Démarrage

Prérequis : Node 22 et pnpm (la version est fixée par `packageManager`, `corepack enable` suffit).

```bash
cd portfolio
corepack enable
pnpm install
cp env/.env.frontend.template .env.local      # puis renseigner DIRECTUS_URL et DIRECTUS_WEBSITE_TOKEN
pnpm dev                                      # http://localhost:3000
```

### Avec Docker (Directus, Postgres et Redis en local)

```bash
cd portfolio
for f in database directus frontend; do cp env/.env.$f.template env/.env.$f; done
# renseigner les valeurs, puis :
docker compose up -d
```

| Service | URL |
| --- | --- |
| Frontend (hot reload) | http://localhost:3000 |
| Directus | http://localhost:8055 |

Les fichiers uploadés dans le Directus local sont dans `backend/uploads/`. Pour créer les collections, les droits et le token du site dans ce Directus : `node directus/setup.mjs --apply` ([`directus/README.md`](directus/README.md)).

## Scripts

| Commande | Rôle |
| --- | --- |
| `pnpm dev` | Serveur de développement |
| `pnpm build` / `pnpm start` | Build de production / serveur `standalone`, comme dans l'image Docker (`next start` ne fonctionne pas avec `output: "standalone"` depuis Next 16) |
| `pnpm lint` | ESLint (flat config) |
| `pnpm typecheck` | TypeScript |
| `pnpm test` | Tests (Vitest) : négociation de la langue, proxy d'assets Directus, nettoyage du HTML, schéma Directus |
| `pnpm check` | Les trois précédents |
| `pnpm format` | Prettier |

## Configuration (lue au démarrage du serveur)

| Variable | Exemple | Rôle |
| --- | --- | --- |
| `SITE_URL` | `https://deslock.fr` | URL publique (canonical, sitemap, Open Graph) |
| `SITE_NOINDEX` | `true` sur staging | `noindex` sur toutes les pages, `robots.txt` fermé |
| `DIRECTUS_URL` | `http://directus` | API Directus, jamais exposée publiquement : en cluster, Service `directus` du namespace (`k8s/cluster/directus-service.example.yaml`) |
| `DIRECTUS_WEBSITE_TOKEN` | secret | Token de l'utilisateur Directus « website », en lecture seule |
| `GOOGLE_SITE_VERIFICATION` | optionnel | Balise de la Search Console |
| `DIRECTUS_SYNC_TOKEN` | secret, optionnel | Token de l'utilisateur Directus « sync » : écritures de la synchronisation Steam / MyAnimeList |
| `SYNC_CRON_SECRET` | secret, optionnel | Bearer attendu par `POST /api/sync` (CronJob nocturne). Depuis `/admin`, la session suffit |
| `STEAM_API_KEY`, `STEAM_ID` | secrets, optionnels | Bibliothèque Steam → jeux vidéo |
| `MAL_CLIENT_ID`, `MAL_USERNAME` | secrets, optionnels | Listes MyAnimeList → anime et manga |

Synchronisation : les nouvelles entrées arrivent en brouillon. Elle tient à jour la progression (sauf si « progression verrouillée » est cochée), la note MAL, les épisodes / chapitres, le temps de jeu Steam et la couverture quand il n'y en a pas. Elle ne touche jamais aux critiques, au Top 5, au statut de publication ni aux textes écrits à la main. Les entrées existantes sont reliées par identifiant, sinon par titre. `/api/sync?dryRun=1` liste ce qui changerait. Pour les tests : `STEAM_API_BASE`, `STEAM_CDN_BASE` et `MAL_API_BASE` pointent vers un faux serveur.

Aucune variable `NEXT_PUBLIC_*` : la même image Docker sert en staging et en production.

## Structure

| Dossier | Contenu |
| --- | --- |
| `app/[locale]/` | Pages (fr, en) : accueil, à propos, `video-games`, `anime`, `manga`, `series`, `films`, blog, galerie, contact ; admin (`/admin`, connexion avec un compte Directus qui a accès à l'app) |
| `app/api/` | Routes serveur : lecture et écriture Directus, proxy des images (`util/directus-asset.ts`) |
| `proxy.ts` | Redirection de langue, rafraîchissement de la session admin, `noindex` |
| `util/` | Config, client Directus, i18n, métadonnées SEO, nettoyage HTML |
| `components/` | Composants d'interface (`collections/` : pages de catégorie, cartes, filtres ; `about/` : stats, Top 5, genres) |
| `styles/globals.css` | Thème (variables clair/sombre, jeton `muted`), animations |

## Déploiement

Kubernetes (k3s) via GitHub Actions, avec les branches `dev` → `staging` → `main` :
- [../k8s/README.md](../k8s/README.md) : mise en place, Secrets et Variables, exploitation ;
- [../ops/BRANCHES.md](../ops/BRANCHES.md) : flux des branches et promotion.
