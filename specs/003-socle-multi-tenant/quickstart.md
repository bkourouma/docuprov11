# Quickstart : validation du socle multi-tenant

Objet : valider pas à pas le socle multi-tenant (`specs/003-socle-multi-tenant/spec.md`) sur un poste de
développement, avec une base **jetable**. Pour la reprise d'une installation réelle, suivre
`specs/003-socle-multi-tenant/runbook-reprise.md` (et non ce document).

Toutes les commandes se lancent depuis la racine du dépôt. Prérequis : Node 20 ou plus, pnpm 9, PostgreSQL
(client `psql` et serveur ; une base vide suffit), Redis pour lancer l'API et le worker (inutile pour les tests).

Règle : ne jamais pointer ces essais vers la base de développement partagée ni vers une base de production.
Les tests d'intégration lisent `MT_TEST_DATABASE_URL` et sont ignorés si elle n'est pas définie.

## 1. Installation et génération

```
pnpm install --frozen-lockfile
pnpm --filter @archivage/db prisma:generate
pnpm --filter "@archivage/api^..." build
```

La dernière commande construit les paquets dont dépend l'API (`@archivage/db`, `storage`, etc.).
Pour construire aussi le worker : `pnpm --filter @archivage/worker build`.

## 2. Tests unitaires (sans base de données)

```
pnpm --filter @archivage/api exec jest --maxWorkers=2
pnpm --filter @archivage/worker test
pnpm --filter @archivage/web test
```

Cibles utiles pour le socle :

```
pnpm --filter @archivage/api exec jest src/common/tenant src/common/tenant-guards --maxWorkers=2
pnpm --filter @archivage/api exec jest src/common/tenancy-campaign --maxWorkers=2
pnpm --filter @archivage/api exec jest src/i18n --maxWorkers=2
```

- `src/common/tenant-guards` : gardes statiques (pas de requête SQL brute non cadrée, pas de
  `new PrismaClient`, inventaire des routes dans `route-inventory.ts`).
- `src/common/tenancy-campaign` : campagne d'étanchéité module par module.

Les tests marqués « intégration » sont ignorés tant que `MT_TEST_DATABASE_URL` n'est pas définie.

## 3. Base jetable et tests d'intégration

1. Créer une base vide sur un serveur PostgreSQL de test (exemple : `createdb mt_test`), puis appliquer les migrations :

```
set DATABASE_URL=postgresql://<utilisateur>@127.0.0.1:<port>/mt_test      (PowerShell : $env:DATABASE_URL = "...")
pnpm --filter @archivage/db prisma:deploy
```

Les migrations utilisent des colonnes `vector(...)` : l'extension `pgvector` doit être disponible sur ce serveur
(image `pgvector/pgvector` du `docker-compose.yml`, par exemple).

2. Lancer les tests d'intégration et la campagne contre cette base :

```
set MT_TEST_DATABASE_URL=postgresql://<utilisateur>@127.0.0.1:<port>/mt_test
pnpm --filter @archivage/api exec jest integration --runInBand
pnpm --filter @archivage/api exec jest src/common/tenancy-campaign --runInBand
```

3. Supprimer la base à la fin (`dropdb mt_test`). Les tests de fichiers utilisent des dossiers temporaires du système, jamais `ARCHIVES`.

## 4. Reprise : aperçu (dry-run)

Sur une copie jetable d'une installation à un seul espace (base restaurée dans une base de test, dossier
`ARCHIVES` copié ailleurs), lancer l'aperçu : il ne modifie ni la base ni les fichiers.

```
pnpm --filter @archivage/api reprise --dry-run --archives-root <copie-archives> --database-url <url-base-de-test> --report-dir <dossier-rapports>
```

Contrôler le rapport produit (décomptes avant/après, déplacements prévus, conflits éventuels). L'exécution
(`--confirm`), l'attestation de sauvegarde, les codes de sortie et le retour arrière sont décrits dans
`runbook-reprise.md`. Ne lancer `--confirm` que sur la copie jetable pour cette validation.

## 5. Premier exploitant

L'outil `create-operator` crée le premier compte exploitant (aucune appartenance, changement de mot de passe
imposé à la première connexion, aucun e-mail) et une ligne du journal de la plateforme. Le mot de passe est lu dans une variable
d'environnement, jamais passé en argument.

```
set OPERATOR_PASSWORD=<mot de passe de 12 caractères ou plus, voir l'aide de la commande>
pnpm --filter @archivage/api create-operator --dry-run --login <identifiant> --password-env OPERATOR_PASSWORD --database-url <url>
pnpm --filter @archivage/api create-operator --confirm  --login <identifiant> --password-env OPERATOR_PASSWORD --database-url <url>
```

`--dry-run` (défaut) vérifie sans écrire ; `--confirm` crée le compte. Codes de sortie : 0 créé ou déjà exploitant,
1 erreur, 2 refus (arguments, identifiant pris par un compte non exploitant). `--help` rappelle les bornes de longueur du mot de passe.

## 6. Parcours de bout en bout (API et web lancés sur la base jetable)

Variables minimales (voir `.env.example`) : `DATABASE_URL`, `REDIS_URL`, `ARCHIVES_PATH` (dossier jetable),
`JWT_SECRET`. Lancer `pnpm --filter @archivage/api dev`, `pnpm --filter @archivage/worker dev` et
`pnpm --filter @archivage/web dev`, puis dérouler :

1. **Connexion de l'exploitant** avec le compte de la section 5 ; changer le mot de passe demandé, puis ouvrir la console exploitant.
2. **Ouverture d'un tenant** (console exploitant, ou `POST /platform/tenants`) : nom, identifiant court, adresse du premier administrateur.
3. **Invitation** : l'invitation du premier administrateur part de `POST /platform/tenants/:tenantId/invitations` ; le lien d'acceptation
   ouvre `accept-invitation` (créer le compte ou rattacher un compte existant).
4. **Administration du tenant** : le premier administrateur invite des collaborateurs (`/invitations`) et gère les rôles.
5. **Bascule** : un compte rattaché à deux tenants utilise le sélecteur (`GET /auth/tenants`, `POST /auth/switch-tenant`) ;
   vérifier que les données de l'autre tenant ne sont ni listées ni accessibles (réponse 404 générique).
6. **Suspension** : l'exploitant suspend le tenant en indiquant un motif (`POST /platform/tenants/:tenantId/suspend`) ; les
   collaborateurs ne peuvent plus y lire ni y écrire, les traitements automatiques l'ignorent, rien n'est effacé ;
   `reactivate` rétablit l'accès. Auteur, date et motif figurent dans l'historique du tenant.

## 7. Contrôles avant fusion

```
pnpm --filter @archivage/api lint
pnpm --filter @archivage/worker lint
pnpm --filter @archivage/db lint
pnpm --filter @archivage/api build
pnpm --filter @archivage/worker build
```

Le build de l'API (`tsconfig.build.json`) exclut les fichiers de test et d'analyse (`*.spec.ts`, `*.fake.ts`, `testing/`,
`test-support/`, `tenant-guards/`, `tenancy-campaign/`) : aucun ne doit apparaître dans `apps/api/dist`.
