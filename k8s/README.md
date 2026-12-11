# Déploiement Kubernetes du site Deslock

Next.js (standalone) sur k3s, Traefik, derrière Cloudflare. Les images sont sur GHCR, le déploiement passe par GitHub Actions.

```
GitHub (staging/main) ──build.yaml──▶ ghcr.io/deslock-dev/deslock-dev:<sha>
                         │
                         └─deploy.yaml──▶ kubectl (compte github-deployer, limité au namespace)
                                              │
Visiteur ─▶ Cloudflare (SSL Full) ─▶ Traefik (IngressRoute, certificat par défaut) ─▶ Service ─▶ Pod web :3000
                                                                                    │
                                                          Service directus ─▶ Directus (côté serveur, pas de DNS public)
```

## Fichiers

| Fichier | Rôle | Appliqué par |
| --- | --- | --- |
| `cluster/namespaces.yaml` | Namespaces `deslock-prod` et `deslock-staging` | Admin, une fois |
| `cluster/directus-service.example.yaml` | Service `directus` (ExternalName) de chaque namespace vers le Service Directus du cluster. La vraie cible reste hors du dépôt | Admin, une fois par namespace |
| `cluster/traefik-config.example.yaml` | IP réelle des visiteurs derrière Cloudflare (Traefik k3s). **Partagé avec les autres apps** : à fusionner | Admin, optionnel |
| `rbac/deployer.yaml` | Compte `github-deployer` par namespace : sans suppression, sans exec, sans droits sur le cluster | Admin, une fois |
| `rbac/make-kubeconfig.sh` | Produit le secret `KUBE_CONFIG` de chaque environnement | Admin, une fois |
| `base/` | Deployment `deslock-web` et Service, communs aux deux environnements | Workflow |
| `production/`, `staging/` | Kustomization, IngressRoute (et redirection www en prod) | Workflow |
| `*/secret.example.yaml` | Forme des objets créés par le workflow (exemple, sans valeurs) | — |
| `../.github/workflows/ci.yaml` | Lint, typecheck, tests, build, audit : sur PR et sur `dev` | — |
| `../.github/workflows/build.yaml` | Image `:<sha>` construite sur `staging`, promue (re-tag `latest`) sur `main`, puis appel de `deploy.yaml` | — |
| `../.github/workflows/deploy.yaml` | Workflow réutilisable (appelé par `build.yaml`) : config, secrets, `apply -k`, rollout, tests de fumée | — |

## Branches et environnements

| Branche | Workflow | Environnement GitHub | Namespace | URL |
| --- | --- | --- | --- | --- |
| `feature/*` → PR | CI | — | — | — |
| `dev` | CI | — | — | — |
| `staging` | CI + build + deploy | `staging` | `deslock-staging` | https://staging.deslock.fr |
| `main` | promotion de l'image + deploy | `production` | `deslock-prod` | https://deslock.fr |

Promotion en fast-forward, sans merge commit : voir [../ops/BRANCHES.md](../ops/BRANCHES.md).

## GitHub : Secrets et Variables (par environnement)

**Secrets**

| Nom | staging | production | Contenu |
| --- | --- | --- | --- |
| `KUBE_CONFIG` | requis | requis | `NAMESPACE=deslock-<env> ./k8s/rbac/make-kubeconfig.sh https://<api>:6443` |
| `DIRECTUS_WEBSITE_TOKEN` | requis | requis | Token statique de l'utilisateur Directus « Deslock website » (lecture des éléments publiés des collections `deslock_*` et des fichiers du dossier Deslock uniquement), créé par `portfolio/directus/setup.mjs` |
| `DIRECTUS_SYNC_TOKEN` | optionnel | optionnel | Token de l'utilisateur Directus « Deslock sync » (`setup.mjs`). Sans lui, la synchronisation Steam / MyAnimeList ne fait rien |
| `SYNC_CRON_SECRET` | optionnel | optionnel | Secret de l'appel nocturne de `/api/sync` par la CronJob : `openssl rand -hex 32 \| gh secret set SYNC_CRON_SECRET --env <env>`. Sans lui, la CronJob s'arrête sans rien faire |
| `STEAM_API_KEY`, `STEAM_ID` | optionnel | optionnel | Clé Web API Steam et SteamID64 (17 chiffres) du compte. Profil public, « Détails des jeux » publics |
| `MAL_CLIENT_ID`, `MAL_USERNAME` | optionnel | optionnel | Client ID d'une application MyAnimeList (API v2) et nom d'utilisateur. Listes publiques |
| `GHCR_PULL_TOKEN`, `GHCR_PULL_USER` | optionnel | optionnel | Seulement si le paquet GHCR est privé (PAT classique `read:packages`) |

**Variables**

| Nom | staging | production | Exemple |
| --- | --- | --- | --- |
| `PUBLIC_SITE_URL` | requis | requis | `https://staging.deslock.fr` / `https://deslock.fr` |
| `DIRECTUS_URL` | requis | requis | `http://directus` : le Service `directus` du namespace (`cluster/directus-service.example.yaml`), qui pointe vers le Directus de staging ou de production |
| `SITE_NOINDEX` | `true` | `false` | `true` ajoute `X-Robots-Tag: noindex` sur toutes les pages |
| `GOOGLE_SITE_VERIFICATION` | — | optionnel | Code de la Search Console |
| `IMAGE_PLATFORMS` (variable du dépôt) | | | `linux/amd64` par défaut, `linux/amd64,linux/arm64` pour des nœuds ARM |

## Mise en place (une fois)

1. **Namespaces et comptes** (admin du cluster) :
   ```bash
   kubectl apply -f k8s/cluster/namespaces.yaml
   kubectl apply -f k8s/rbac/deployer.yaml
   ```
2. **KUBE_CONFIG** de chaque environnement :
   ```bash
   NAMESPACE=deslock-staging    ./k8s/rbac/make-kubeconfig.sh https://<ip-ou-nom>:6443 | gh secret set KUBE_CONFIG --env staging
   NAMESPACE=deslock-prod ./k8s/rbac/make-kubeconfig.sh https://<ip-ou-nom>:6443 | gh secret set KUBE_CONFIG --env production
   ```
   ✔︎ `KUBECONFIG=<(… | base64 --decode) kubectl -n deslock-staging auth can-i create deployments` → `yes`, et `auth can-i delete deployments` → `no`.
3. **TLS et Cloudflare** : pour l'instant, Traefik présente son certificat par défaut (`tls: {}` dans les IngressRoutes), et Cloudflare doit être en SSL **Full** (pas « Full (strict) », qui exige un certificat valide : erreur 526). Désactiver Rocket Loader et Email Address Obfuscation, qui cassent la CSP. Pour passer plus tard au certificat Origin, voir « Certificat Cloudflare Origin (plus tard) » ci-dessous.
4. **DNS** : l'enregistrement `staging` doit être **proxied** (nuage orange). Supprimer `www.staging`.
5. **GitHub** : environnements `staging` (branche autorisée : `staging`) et `production` (branche autorisée : `main`), avec les Secrets et Variables ci-dessus. `../ops/github-setup.sh environments` les crée.
6. **Paquet GHCR** : le rendre public (Package settings → Change visibility), ou définir `GHCR_PULL_TOKEN`.
7. **Premier déploiement.** Pousser sur `staging`, vérifier https://staging.deslock.fr, puis promouvoir vers `main` (`../ops/BRANCHES.md`).

## Certificat Cloudflare Origin (plus tard)

Avec le mode « Full », Cloudflare chiffre jusqu'au serveur mais ne vérifie pas le certificat. « Full (strict) » avec un certificat Origin ferme cette faille.

1. Cloudflare → SSL/TLS → Origin Server → Create Certificate, pour `deslock.fr` et `*.deslock.fr` (15 ans par défaut). Garder la clé dans le gestionnaire de mots de passe.
2. Le mettre dans chaque namespace :
   ```bash
   for ns in deslock-prod deslock-staging; do
     kubectl -n $ns create secret tls deslock-tls --cert=origin.pem --key=origin-key.pem
   done
   ```
3. Dans `production/ingressroute.yaml` et `staging/ingressroute.yaml`, remplacer `tls: {}` par :
   ```yaml
   tls:
     secretName: deslock-tls
   ```
   Le workflow vérifie alors que ce Secret existe avant de déployer.
4. Déployer (staging, puis prod), puis passer Cloudflare en **Full (strict)**.

## Synchronisation Steam / MyAnimeList

La CronJob `deslock-sync` (`base/sync-cronjob.yaml`) appelle chaque nuit à 4 h 17 (Europe/Paris) `POST http://deslock-web/api/sync` avec `SYNC_CRON_SECRET`. Le travail est fait par le site (`portfolio/util/sync`). Elle est suspendue en staging (patch de `staging/kustomization.yaml`) : la synchronisation s'y lance à la main depuis `/admin`.

Les identifiants de compte (`STEAM_ID`, `MAL_USERNAME`) sont des Secrets et non des Variables : ils sont ainsi masqués dans les logs publics d'Actions.

Le compte `github-deployer` doit pouvoir gérer les CronJobs : après une mise à jour de `rbac/deployer.yaml`, le réappliquer (admin du cluster) **avant** le déploiement :

```bash
kubectl apply -f k8s/rbac/deployer.yaml
kubectl -n deslock-prod create job --from=cronjob/deslock-sync sync-now   # lancer une synchronisation tout de suite
kubectl -n deslock-prod logs job/sync-now
```

## Exploitation

```bash
ns=deslock-prod
kubectl -n $ns get pods,svc,ingressroutes
kubectl -n $ns logs -l app.kubernetes.io/component=web -f
kubectl -n $ns rollout history deploy/deslock-web
kubectl -n $ns rollout undo deploy/deslock-web          # revenir à la version précédente
kubectl -n $ns get deploy deslock-web -o jsonpath='{.spec.template.spec.containers[0].image}'   # SHA déployé
```

Redéployer sans changer de code (par exemple après avoir changé une Variable) : Actions → « Build and push the image » → Re-run (ou « Run workflow » sur la branche). L'image existe déjà, l'étape de build est sautée et le déploiement repart. Comme l'image ne change pas, le workflow redémarre le pod pour recharger la config.

## Dépannage

| Symptôme | Cause | Correction |
| --- | --- | --- |
| « Secret KUBE_CONFIG is missing » | Secret absent dans l'environnement GitHub | Étape 2 |
| « Secret deslock-tls is missing » | IngressRoute passée au certificat Origin sans le Secret dans ce namespace | « Certificat Cloudflare Origin (plus tard) », étape 2 |
| `ImagePullBackOff` (401) | Paquet GHCR privé sans `GHCR_PULL_TOKEN` | Étape 6 |
| Erreur 526 Cloudflare | Mode Full (strict) avec le certificat par défaut de Traefik | Repasser en « Full », ou installer le certificat Origin |
| Pages de collections vides, `[collections] … FORBIDDEN` dans les logs | Collections absentes ou token sans droits | `node portfolio/directus/setup.mjs` (voir `portfolio/directus/README.md`) |
| `[collections] … fetch failed` dans les logs | Service `directus` absent du namespace, ou NetworkPolicy du namespace Directus qui bloque | `cluster/directus-service.example.yaml` |
| Couvertures ou images en 404 | Fichiers absents du stockage Directus, ou hors du dossier Deslock | Vérifier le dossier du fichier dans Directus |
| `invalid Kustomization … newTag` | Tag non mis entre guillemets (un SHA fait de chiffres est lu comme un nombre) | Le workflow met le tag entre guillemets ; garder le `sed` tel quel |
| Les visiteurs ont tous la même IP (limites par IP) | Traefik voit l'IP de Cloudflare | `cluster/traefik-config.example.yaml` |

## Vérifié sur un k3s local (OrbStack, Traefik)

- Le compte `github-deployer` peut créer et modifier deployments, services, secrets, configmaps, ingressroutes et middlewares. Il ne peut **pas** supprimer, ni faire `exec`, ni créer de namespace, ni agir dans l'autre namespace.
- Les blocs `run` de `deploy.yaml`, exécutés avec ce compte, aboutissent à un rollout réussi : pod non-root, système de fichiers en lecture seule.
- À travers Traefik (avec un certificat Origin factice) : health 200, CSP et HSTS présents, `X-Robots-Tag: noindex` sur staging, `/about` avec `Accept-Language: de` → `/fr/about`, traversée de chemin → 400, `www` → 301 vers l'apex.
- Redéployer le même SHA déclenche bien le `rollout restart`.
