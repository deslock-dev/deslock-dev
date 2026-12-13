# Directus du site

Le site lit son contenu dans Directus (côté serveur uniquement) : une collection par catégorie, plus le blog et la galerie. Tout est préfixé `deslock_`, ce qui permet de partager une instance Directus avec d'autres sites sans mélanger les contenus.

| Collection | Page |
| --- | --- |
| `deslock_video_games`, `deslock_anime`, `deslock_manga`, `deslock_series`, `deslock_films` | `/<locale>/video-games`, `/anime`, `/manga`, `/series`, `/films` et la page À propos (statistiques, Top 5, « En ce moment ») |
| `deslock_blog_posts` | `/<locale>/blog` |
| `deslock_media_posts` | `/<locale>/gallery` |

Les champs sont décrits dans `schema.mjs`. Les valeurs de progression (`playing`, `completed`…) doivent rester alignées sur `util/collections-config.ts` : `tests/directus-schema.test.ts` le vérifie.

## Mise en place

```sh
cd portfolio
# Token statique d'un administrateur Directus (jamais commité, jamais dans un log)
export DIRECTUS_URL=http://localhost:8055 DIRECTUS_ADMIN_TOKEN=...
node directus/setup.mjs            # simulation : liste ce qui serait créé ou modifié
node directus/setup.mjs --apply    # applique
```

Le script peut être relancé : il ne crée que ce qui manque, met à jour la liste des choix des champs existants (nouveaux statuts) et remet les permissions de ses politiques à l'état attendu. Il crée :

- le dossier de fichiers **Deslock** ;
- le groupe `deslock_site` et les collections de `schema.mjs` (les champs manquants sont ajoutés aux collections existantes, rien n'est supprimé) ;
- la politique **Deslock website**, sans accès à l'application : lecture des éléments `published` des collections `deslock_*` et des fichiers du dossier Deslock, rien d'autre ;
- la politique **Deslock admin**, avec accès à l'application : création, lecture, modification et suppression dans les collections `deslock_*`. Les fichiers qu'elle envoie arrivent dans le dossier Deslock, et elle ne voit ni ne déplace aucun autre fichier ;
- la politique **Deslock sync**, sans accès à l'application, pour la synchronisation Steam / MyAnimeList : création, lecture et modification (jamais de suppression) dans les collections synchronisées (jeux vidéo, anime, manga), import de couvertures dans le dossier Deslock uniquement ;
- les rôles du même nom, et les utilisateurs « Deslock website » et « Deslock sync » avec un token statique chacun. Un token n'est affiché qu'une fois, à la création ou avec `--rotate-token` (website) / `--rotate-sync-token` (sync) : ce sont les secrets `DIRECTUS_WEBSITE_TOKEN` et `DIRECTUS_SYNC_TOKEN`.

Ensuite :

1. Compte de `/admin` : `--admin-email <e-mail>` le crée avec le rôle **Deslock admin** et un mot de passe aléatoire, affiché une seule fois. Se connecter ensuite à l'application Directus pour changer ce mot de passe et activer la 2FA. Un compte qui existe déjà n'est jamais modifié : si son rôle est différent, le script le signale. La connexion à `/admin` exige l'accès à l'application Directus.
2. Lire la section « To check » en fin de sortie (aussi en simulation). Elle liste les autres politiques qui lisent les collections `deslock_*`, ou tous les fichiers sans filtre de dossier : sur une instance partagée, ces dernières peuvent lire les fichiers de Deslock. `--restrict-files` leur ajoute « dossier vide ou différent de Deslock », en gardant leurs règles. Un simple `folder ≠ Deslock` cacherait aussi les fichiers sans dossier (en SQL, `NULL ≠ x` n'est pas vrai).

## Vérifié

Sur un Directus 11.10.2 local avec une collection, un fichier et une politique d'un autre site :

| Compte | Résultat |
| --- | --- |
| Deslock website | Lit les éléments publiés (pas les brouillons) et les fichiers du dossier. Refusé (403) sur l'autre collection, l'autre fichier, `/users` et toute écriture |
| Deslock admin | Gère les collections `deslock_*`. Ses envois arrivent dans le dossier Deslock, sortir un fichier du dossier est refusé (400), l'autre collection et l'autre fichier sont refusés (403) |
| Autre site, après `--restrict-files` | Lit toujours ses fichiers à la racine et dans son dossier, plus aucun fichier du dossier Deslock (403) |
| Deslock sync | Crée et modifie les éléments synchronisés, importe les couvertures dans le dossier Deslock. Refusé (403) sur la suppression, les autres collections et `/users`. Un import hors du dossier est refusé (validation) |
| Site | Pages de catégories, page À propos et couvertures rendues. La couverture d'un fichier hors dossier répond 404 |
