# Campagne d'étanchéité multi-tenant

Tests de bout en bout (vraie base PostgreSQL, vrais services, vrai client Prisma étendu, vrais
gardes) qui vérifient qu'un tenant ne voit, ne modifie ni ne supprime rien d'un autre tenant
(story 1, SC-001 à SC-004, FR-012, FR-013, FR-022). Phase 1 (H5-A) : modules documentaires.
H5-B et H5-C réutilisent le harnais ci-dessous.

## Lancer

Base jetable obligatoire (jamais la base de développement) :

    MT_TEST_DATABASE_URL=postgresql://postgres@127.0.0.1:<port>/<base> \
      pnpm --filter @archivage/api exec jest src/common/tenancy-campaign --runInBand

- Sans `MT_TEST_DATABASE_URL`, les suites sont ignorées avec un titre explicite (`IGNORÉ`).
- La variable égale à `DATABASE_URL` est refusée.
- La base doit être migrée. Le harnais complète les seuls référentiels communs vides
  (`permission_level`, `intercalaire_category`) sans jamais les supprimer, et retire tout ce qu'il a créé.
- Les fichiers binaires vont dans un dossier temporaire (jamais le dossier ARCHIVES réel).
- `coverage.spec.ts` n'a pas besoin de base.

## Obtenir le total

Chaque fichier écrit sa part dans `<dossier>/parts/<fichier>.json`, puis le rapport fusionné
`<dossier>/tenancy-campaign-report.json` (scénarios, vérifications, fuites, par module, opération,
niveau et sens). Dossier : `TENANCY_CAMPAIGN_REPORT_DIR`, sinon `<tmp>/tenancy-campaign`. Chaque
fichier affiche aussi une ligne de bilan avec le total du dossier. Pour repartir de zéro, supprimer le dossier
avant de lancer. Les fuites doivent valoir 0.

## Convention de nommage

Tous les fichiers non-spec du harnais se nomment `*.fake.ts` : `tsconfig.build.json` exclut déjà
`**/*.fake.ts`, `**/*.spec.ts` et `src/common/tenancy-campaign/**`, rien ne part dans `dist`.
Pas de SQL brut sur table tenant ni de `new PrismaClient` dans les fichiers non-spec (garde `tenant-guards`).

## API du harnais (`harness/index.fake.ts`)

Application de test :

    createCampaignApp({ databaseUrl, archivesPath, modules?, controllers?, providers?,
                        overrides?: [{ provide, useValue }], env? }): Promise<CampaignApp>
    CampaignApp = { app, http: { get|post|put|patch|delete(path, token?) }, prisma, get(Token),
                    tokenFor(tenant, user): string, close() }

`path` s'écrit sans le préfixe `/api`. Les dépendances externes (Redis/BullMQ, messagerie, IA, OCR)
sont remplacées par des doubles explicites via `overrides`.

Suite et scénarios :

    describeCampaign({ module, title, modules, controllers?, providers?, overrides?, env? },
      (suite) => {
        suite.scenario(operation, 'nom', async (s) => { ... }, 'service' | 'http');
      });
    operation : 'lecture' | 'liste' | 'recherche' | 'ecriture' | 'suppression'
                | 'telechargement' | 'export' | 'job'

Dans un scénario (`Scenario`) :

    s.world.A / s.world.B            deux tenants aux libellés identiques (TenantWorld)
    s.get(Classe)                    service réel
    s.http.get|post|...(path, token) appel HTTP (supertest)
    s.token(tenant, 'admin'|'member'|'reader'|'shared')
    s.asTenant(tenant, fn, user?)    appel de SERVICE dans le contexte du tenant
    s.bothWays(({ self, other, dir }) => ...)   joue A->B puis B->A
    s.noLeak(valeur, other, où?)     aucun identifiant ni marqueur de `other` dans la valeur
    s.check(n?)                      compte des `expect` directs

Assertions (`assertions.fake.ts`) :

    expectNoLeak(valeur, forbidden, où?)
    expectIndistinguishable(call(id), idEtranger, { status?: 404 | 'ok' | '4xx' | nombre })
        l'identifiant d'un autre tenant et un identifiant inexistant donnent la même réponse
    expectIndistinguishableHttp(request(id), idEtranger, options?)
    expectNotFound(promesse) / expectHttpNotFound(res)
    responseBody(res), binaryParser (téléchargements)

Monde (`TenantWorld`) : utilisateurs `admin` / `member` / `reader` / `shared` (compte multi-tenant),
rôle, groupe, confidentialité, types, plan, localisation, dossiers, 5 documents (`alpha` à
`epsilon`, avec versions et fichiers réels), prêts, journal, paramétrage de messagerie, terme plein
texte (`searchTerm`), marqueur (`marker`) et `forbidden`.

## Couverture

`campaign-modules.fake.ts` classe chaque dossier de `src/modules` : couvert, exclu (avec
justification) ou attribué à H5-B / H5-C (état qui n'échoue pas mais est compté). `coverage.spec.ts` échoue si un module
n'est pas classé, si une entrée est périmée ou si un fichier cité n'existe pas.

## Limites

- Base jetable sans pgvector : la recherche sémantique vectorielle n'est pas exécutée. Sont testés
  le repli plein texte, la réindexation, le texte de la requête vectorielle (filtre tenant sur
  chaque table) et une variante exécutée où seule l'expression de distance est remplacée.
