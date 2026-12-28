# @archivage/e2e — tests de bout en bout (Playwright)

Une commande monte une pile complète et hermétique (PostgreSQL jetable, Redis, API NestJS,
worker BullMQ, web Next.js), la peuple, lance les tests Chromium, puis arrête tout.
Stratégie, périmètre et index des scénarios : [`docs/e2e/README.md`](../../docs/e2e/README.md).

## Prérequis

- `pnpm install` à la racine (installe `@playwright/test` 1.65.1, qui utilise le Chromium
  `chromium-1255` déjà présent sous `%LOCALAPPDATA%\ms-playwright` ; ailleurs :
  `pnpm --filter @archivage/e2e exec playwright install chromium`).
- Docker Desktop démarré (`docker info` répond) : PostgreSQL (image `pgvector/pgvector:pg17`) et
  Redis (`redis:7-alpine`, conteneur partagé `docupro-e2e-redis` sur 127.0.0.1:6399) et les e-mails
  simulés (`axllent/mailpit:latest`) y tournent. Les trois images sont déjà présentes sur la machine
  de développement.
- Aucun `.env` n'est nécessaire. S'il en existe un (`apps/api/.env`, `.env` à la racine), l'API et le
  worker le chargent, mais une variable déjà posée l'emporte : la pile pose, au besoin à vide, toutes
  celles qui mèneraient à un service réel (`NEUTRALIZED` dans `support/stack/services.ts`).

## Commandes

Depuis la racine du dépôt (ou `pnpm --filter @archivage/e2e <script>`) :

| But                                                          | Commande                                                                                                           |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| Suite complète (monte, teste, arrête)                        | `pnpm e2e`                                                                                                         |
| Un dossier                                                   | `pnpm e2e tests/smoke`                                                                                             |
| Un fichier                                                   | `pnpm e2e tests/smoke/auth.spec.ts`                                                                                |
| Un test (par titre)                                          | `pnpm e2e -g "SMK-02"`                                                                                             |
| Un test (par ligne)                                          | `pnpm e2e tests/smoke/auth.spec.ts:20`                                                                             |
| Débogage pas à pas (inspecteur)                              | `pnpm e2e tests/smoke/auth.spec.ts --debug`                                                                        |
| Navigateur visible                                           | `pnpm e2e --headed --workers=1`                                                                                    |
| Mode UI de Playwright                                        | `pnpm e2e --ui`                                                                                                    |
| Trace systématique                                           | `pnpm e2e --trace on` puis `pnpm --filter @archivage/e2e exec playwright show-trace test-results/<test>/trace.zip` |
| Rapport HTML du dernier lancement                            | `pnpm --filter @archivage/e2e e2e:report`                                                                          |
| Builds seuls de la pile (préchauffe, sans base ni démarrage) | `pnpm --filter @archivage/e2e e2e:build`                                                                           |
| Typecheck + lint du paquet                                   | `pnpm --filter @archivage/e2e lint`                                                                                |

Les arguments après `pnpm e2e` sont passés à `playwright test`. En cas d'échec, la trace, la
capture d'écran et le contexte d'erreur sont dans `apps/e2e/test-results/<test>/` (trace gardée en
cas d'échec seulement).

### Garder la pile montée entre deux lancements (boucle rapide)

```powershell
pnpm --filter @archivage/e2e e2e:up        # monte la pile et rend la main (processus détachés)
pnpm e2e tests/courriers                    # réutilise la pile : démarre en quelques secondes
pnpm e2e tests/courriers -g COU-04          # … autant de fois que voulu
pnpm --filter @archivage/e2e e2e:status     # état des services, PID, journaux
pnpm --filter @archivage/e2e e2e:down       # arrête tout (services + PostgreSQL)
```

Une pile montée par `e2e:up` n'est jamais arrêtée par le teardown de Playwright. Une pile montée
par `pnpm e2e` l'est, sauf avec `E2E_KEEP_STACK=1`. Sur une pile réutilisée, la base n'est PAS
remise à zéro (seuls les comptes fixes, leurs sessions et les seeds de module sont rejoués) :
`e2e:up --fresh` remonte de zéro.

### Relancer après un correctif de code

| Code corrigé                                   | Commande                                                                 | Durée indicative |
| ---------------------------------------------- | ------------------------------------------------------------------------ | ---------------- |
| API (`apps/api`, paquets qu'elle importe)      | `pnpm --filter @archivage/e2e e2e:restart api`                           | voir « Mesures » |
| Worker (`apps/worker`)                         | `pnpm --filter @archivage/e2e e2e:restart worker`                        | idem             |
| Web (`apps/web`, `packages/ui`…), pile en prod | `pnpm --filter @archivage/e2e e2e:restart web` (rebuild Next)            | idem             |
| Web, pile en dev (`E2E_WEB_MODE=dev`)          | rien : rechargement à chaud                                              | immédiat         |
| `packages/db/prisma` (seed, SQL)               | `pnpm --filter @archivage/e2e e2e:up --fresh` (base modèle reconstruite) | ≈ 20 s de plus   |

`restart` reconstruit (turbo pour l'API et le worker, `next build` pour le web, seulement si les
sources ont changé) puis redémarre le seul processus visé ; la base est conservée. Pour corriger
du code web en boucle, monter la pile en dev : `E2E_WEB_MODE=dev pnpm --filter @archivage/e2e e2e:up`
(les pages se compilent à leur première visite : premier passage plus lent, ensuite immédiat).

## Variables d'environnement

| Variable                                   | Défaut                       | Rôle                                                                                                                              |
| ------------------------------------------ | ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| `E2E_API_PORT`                             | `6100`                               | port de l'API                                                                                                                     |
| `E2E_WEB_PORT`                             | `6200`                               | port du web (et clé de la pile : `.tmp/stack-<port>`, `.auth/stack-<port>`)                                                       |
| `E2E_PG_PORT`                              | `6300`                               | port du PostgreSQL jetable (conteneur `docupro-e2e-pg-<port>`) ; 5432 est refusé, comme une `E2E_DATABASE_URL` locale sur ce port |
| `E2E_REDIS_URL`                            | `redis://127.0.0.1:6399/0`           | base Redis de la pile (vidée à chaque montage neuf, `FLUSHDB` seulement)                                                          |
| `E2E_DATABASE_URL`                         | —                                    | base déjà fournie (CI) : ni conteneur, ni DROP ; migrations + seeds idempotents                                                   |
| `E2E_ALLOW_REMOTE`                         | —                                    | `1` (CI seulement) : admet un hôte distant dans `E2E_DATABASE_URL` et `E2E_REDIS_URL`, sinon locaux (localhost, 127.0.0.1, ::1)   |
| `E2E_PG_MODE`                              | `docker`                             | `local` : cluster `initdb` sous `.tmp/pg-<port>` avec les binaires de `E2E_PG_BIN` (exige pgvector)                               |
| `E2E_PG_BIN`                               | `D:/Program Files/PostgreSQL/18/bin` | binaires du mode `local`                                                                                                          |
| `E2E_PG_IMAGE`                             | `pgvector/pgvector:pg17`             | image du mode `docker`                                                                                                            |
| `E2E_WEB_MODE`                             | `prod`                               | `prod` : `next build` + `next start` ; `dev` : `next dev --turbopack`                                                             |
| `E2E_WEB_REBUILD`                          | —                                    | `1` : force le `next build`                                                                                                       |
| `E2E_KEEP_STACK`                           | —                                    | `1` : le teardown laisse la pile montée                                                                                           |
| `E2E_WORKERS`                              | `3`                                  | nombre de workers Playwright                                                                                                      |
| `E2E_MAIL_SMTP_PORT`, `E2E_MAIL_HTTP_PORT` | port web + 1, + 2                    | e-mails simulés (conteneur `docupro-e2e-mail-<port web>`)                                                                         |
| `E2E_CAPTURES_DIR`                         | `test-results/_captures`             | dossier des captures de `inspecterEcran` (le défaut est vidé à chaque lancement)                                                  |
| `E2E_RUN_NAME`                             | —                                    | dossier de résultats propre au lancement, pour en mener plusieurs à la fois sur la même pile (voir « Rapidité »)                  |
| `CI`                                       | —                                    | `retries: 1`, `forbidOnly`                                                                                                        |

Ports attribués par lot :

| Lot          | API  | Web  | PostgreSQL | Redis |
| ------------ | ---- | ---- | ---------- | ----- |
| 0            | 6100 | 6200 | 6300       | `/0`  |
| 1 courriers  | 6110 | 6210 | 6310       | `/1`  |
| 2 archives   | 6120 | 6220 | 6320       | `/2`  |
| 3 GED        | 6130 | 6230 | 6330       | `/3`  |
| 4 workflows  | 6140 | 6240 | 6340       | `/4`  |
| 5 socle      | 6150 | 6250 | 6350       | `/5`  |
| 6 transverse | 6160 | 6260 | 6360       | `/6`  |
| 7 plateforme | 6180 | 6280 | 6380       | `/8`  |
| intégration  | 6170 | 6270 | 6370       | `/7`  |

E-mails simulés : SMTP = port web + 1, interface et API HTTP = port web + 2 (port web 6210 : 6211 et 6212).

Exemple (PowerShell) :

```powershell
$env:E2E_API_PORT=6110; $env:E2E_WEB_PORT=6210; $env:E2E_PG_PORT=6310; $env:E2E_REDIS_URL='redis://127.0.0.1:6399/1'
pnpm e2e tests/courriers
```

## API des fixtures

```ts
import { test, expect } from '../../fixtures'; // depuis apps/e2e/tests/<module>/x.spec.ts
```

Fixtures de test :

| Fixture           | Type                                                             | Rôle                                                                                                                                                                           |
| ----------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `page`            | `Page`                                                           | déjà connectée en administrateur (storageState du global setup, jeton dans `localStorage.token`)                                                                               |
| `api`             | `ApiClient`                                                      | client REST administrateur, propre au test                                                                                                                                     |
| `loginAs`         | `(page, username, password, { tenant? }) => Promise<void>`       | connexion par l'écran, dans toute langue ; vide la session existante, attend la sortie de /login. `tenant` : nom de l'organisation à choisir pour un compte qui en a plusieurs |
| `apiAs`           | `(username, password, { tenantId? }) => Promise<ApiClient>`      | client REST d'un autre utilisateur, libéré en fin de test                                                                                                                      |
| `operatorApi`     | `ApiClient`                                                      | client REST de l'exploitant (routes `platform/…`)                                                                                                                              |
| `loginAsOperator` | `(page) => Promise<void>`                                        | connexion de l'exploitant par l'écran, jusqu'à /platform/tenants                                                                                                               |
| `secondTenant`    | `{ tenantId, name, slug, admin: { username, password }, token }` | second espace, commun à toute la suite                                                                                                                                         |
| `secondApi`       | `ApiClient`                                                      | client REST de l'administrateur du second espace                                                                                                                               |
| `newTenant`       | `(opts?) => Promise<TestTenant>`                                 | ouvre un espace neuf, propre au test (≈ 1 à 2 s) ; `opts` : `name`, `slug`, `adminUsername`, `adminPassword`, `locale`, `extra`                                                |
| `sharedAccount`   | `({ isAdmin? }?) => Promise<{ email, password }>`                | compte membre du premier et du second espace, créé par le vrai parcours d'invitation                                                                                           |
| `openPage`        | `({ as?, langue?, viewport?, path? }?) => Promise<Page>`         | page d'un autre contexte ; `as` : `'main'` (défaut), `'second'`, `'operator'`, `'anonymous'`, un `TestTenant` ou `{ token }`                                                   |
| `langue`          | option `'fr'`, `'en'`, `'es'`, `'ar'`                            | langue de `page` et de `openPage` : `test.use({ langue: 'ar' })`                                                                                                               |
| `mails`           | `MailClient`                                                     | e-mails envoyés par la pile                                                                                                                                                    |
| `ai`              | `FakeAi`                                                         | serveur IA simulé, propre au test                                                                                                                                              |
| `uniq`            | `(prefix?: string) => string`                                    | identifiant unique ASCII (`COU-mh3k2x1a-4f2-1`)                                                                                                                                |

`ApiClient` (`apps/e2e/support/api-client.ts`) — `path` relatif à `/api` (`'courriers'` ou
`'/courriers'`), appelle l'API directement (`http://127.0.0.1:<E2E_API_PORT>/api/…`) :

```ts
api.get<T>(path, opts?)                 // → corps décodé (JSON, sinon texte, sinon undefined)
api.post<T>(path, body?, opts?)
api.put<T>(path, body?, opts?)
api.patch<T>(path, body?, opts?)
api.del<T>(path, opts?)                 // corps éventuel : opts.data
api.upload<T>(path, { field?: 'file', file: 'chemin/sur/disque.pdf' | { name, mimeType, buffer }, fields?: { … } }, opts?)
// opts : { query?: Record<string, scalaire | scalaire[]>, headers?: Record<string,string>, timeout?: ms, data?: corps d'un del }
// connexion coupée sans réponse (ECONNRESET) : un seul rejeu ; une réponse HTTP n'est jamais rejouée
// statut >= 400 → lève ApiError { method, path, status, body } avec un message lisible
api.raw.get / post / put / patch / del / upload   // mêmes signatures, renvoient l'APIResponse Playwright sans lever
api.token, api.baseURL, api.dispose()
```

Exports utiles de `fixtures/index.ts` : `test`, `expect`, `uniq`, `loginAs`, `loginAsOperator`,
`apiAs` (version hors fixture : appeler `dispose()` soi-même), `userMenu(page)`, `inspecterEcran`,
`auditerAccessibilite`, `watchPage`, les comptes (`ADMIN_USER`, `ADMIN_PASSWORD`, `MAIN_TENANT`,
`OPERATOR_USER`, `OPERATOR_PASSWORD`, `SECOND_TENANT`, `SECOND_ADMIN_USER`, `SECOND_ADMIN_PASSWORD`),
`ApiError` et les types. `support/index.ts` exporte en plus `createApiClient({ token?, apiURL?,
headers? })` (sans jeton : client anonyme, pour les 401), `loginApi` (renvoie le jeton),
`loginSession` (renvoie toute la réponse), `operatorClient`, `createTenant`, `createSharedAccount` et
`retryWhenThrottled`, utilisables dans un `beforeAll` ou un seed.

Exemples :

```ts
test('COU-07 refus sans permission', async ({ api, apiAs, uniq }) => {
  const login = uniq('agent');
  await api.post('users', { username: login, password: 'secret12' /* … */ });
  const agent = await apiAs(login, 'secret12');
  expect((await agent.raw.get('admin/roles')).status()).toBe(403);
});

test('ARC-03 dépôt d’un lot', async ({ api }) => {
  await api.upload('acquisition/batches', {
    file: path.join(__dirname, '_helpers/lot.pdf'),
    fields: { categoryId: 1 },
  });
});

test.describe('profil agent', () => {
  test.use({ storageState: { cookies: [], origins: [] } }); // page non connectée
  test('SOC-02 …', async ({ page, loginAs }) => {
    await loginAs(page, 'agent', 'secret12');
  });
});
```

Seed de module (optionnel) — `tests/<module>/_helpers/global-seed.ts`, exécuté par le global setup
après le socle, à chaque lancement (donc **idempotent**) :

```ts
import type { GlobalSeedContext } from '../../../support';
export default async function seed({ api }: GlobalSeedContext): Promise<void> {
  // ex. créer un utilisateur de test s'il n'existe pas
}
```

### Comptes et espaces

| Compte         | Mot de passe          | Espace                                                                 |
| -------------- | --------------------- | ---------------------------------------------------------------------- |
| `admin`        | `E2e-Admin-2026`      | « Organisation principale » (tenant 1), administrateur : `page`, `api` |
| `operateur`    | `E2e-Exploitant-2026` | aucun : console exploitant (`/platform`)                               |
| `admin-second` | `E2e-Second-2026`     | « Organisation seconde », administrateur : `secondApi`                 |

Le global setup change les mots de passe provisoires du seed (ce qui lève l'obligation de changement),
ouvre le second espace et écrit les sessions dans `.auth/stack-<port web>/`. **Ne changez ni le mot de
passe ni l'état de ces trois comptes dans un test** : leurs jetons sont partagés par toute la suite.
Créez un compte, ou un espace avec `newTenant()`.

`admin` est `isAdmin`, membre du groupe « Administrateurs » (groupe par défaut) et porte le rôle système
« Admin système » (toutes les permissions de menu). Les seeds de référence (types, dossiers, plan de
classement…) ne remplissent que le premier espace.

```ts
test('étanchéité', async ({ api, secondApi }) => { … });            // deux espaces par l'API
const page = await openPage({ as: 'second', path: '/dashboards' });   // le second, à l'écran
const exploitant = await openPage({ as: 'operator', path: '/platform/tenants' });
const tenant = await newTenant();                                     // espace propre au test
const mobile = await openPage({ as: tenant, viewport: { width: 390, height: 844 }, langue: 'ar' });
const { email, password } = await sharedAccount();                    // deux espaces : écran de choix
await loginAs(await openPage({ as: 'anonymous' }), email, password, { tenant: 'Organisation seconde' });
```

### Langues

Le français est la langue de tous les tests ; la page suit le cookie `docupro-locale`, posé par
l'option `langue`. Pour un test dans les quatre langues, voir `tests/smoke/langues.spec.ts`. Messages
de l'API : `createApiClient({ token, headers: { 'Accept-Language': 'en' } })`.

### E-mails

Tout ce que la pile envoie arrive dans Mailpit (`http://127.0.0.1:<port web + 2>`, consultable au
navigateur) ; rien ne sort. La boîte est commune : une adresse unique par test.

```ts
const email = `${uniq('invite').toLowerCase()}@docupro-e2e.test`;
await api.post('invitations', { email, isAdmin: false });
const mail = await mails.wait({ to: email, subject: /invit/i }); // 15 s au plus ; ignore: déjà vus
await page.goto(mails.link(mail, '/accept-invitation')); // ou /reset-password, /confirm-email
mails.token(mail, '/accept-invitation'); // le jeton seul
await mails.list({ to: email }); // aucun e-mail attendu : toEqual([])
await mails.setOutage(true); // panne SMTP : *.global.spec.ts seulement, à rétablir (false) en finally
```

`Mail` : `{ id, subject, from: { name, address }, to, replyTo, text, html, links }`.
`retryWhenThrottled(() => …)` rejoue une fois, après une minute, un appel refusé par un limiteur (429).

### IA simulée

`ai` est un serveur compatible OpenAI, dans le processus du test (`support/ai.ts`). Rien n'est modifié
dans l'application : `ai.enable(espace)` règle le point d'accès IA de l'espace au nom de l'exploitant,
puis le mode au nom de son administrateur. Tout est désactivé en fin de test. Le réglage vaut pour tout
l'espace : utilisez `newTenant()`, pas le premier espace.

```ts
const tenant = await newTenant();
await ai.enable(tenant);                          // ou 'cloud' : clé factice, masquage obligatoire
ai.respond({ html: '<p>Brouillon.</p>' });        // réponse fixe (objet : JSON ; chaîne : texte)
ai.respond((r) => ({ … }), /facture/i);           // seulement si la demande contient « facture »
ai.fail(503);                                     // panne ; ai.reset() oublie règles et appels
expect(ai.requests[0]).toMatchObject({ kind: 'completion', authorized: false });
```

Sans règle : le plus petit objet conforme au schéma JSON demandé, ou « Réponse simulée. » ; les vecteurs
rapprochent deux textes qui partagent des mots. Limitation : le serveur s'arrête avec le test, un job
encore en file dans le worker échouera ensuite ; attendez son résultat avant la fin du test.

### Contrôle d'un écran

```ts
const report = await inspecterEcran(page, 'COU-12 fiche courrier');
expect(report.textesNonTraduits).toEqual([]); // hors français, à relire : une donnée peut coïncider
expect(await auditerAccessibilite(page)).toEqual([]);
```

`inspecterEcran` attend la fin du chargement, enregistre une capture pleine page (`<nom>.png`) et fait
échouer le test, à la fin et sans l'interrompre, si depuis l'inspection précédente il y a eu une réponse
4xx/5xx de /api, une exception ou une erreur console, ou si l'écran déborde en largeur ou montre une clé
brute (`mail.arrived`, `{nom}`). `{ ignorer: [/^réponse en erreur : 403/] }` pour un problème voulu par le
test, `{ verifier: false }` pour un simple relevé. Les pages de `page` et `openPage` sont surveillées dès
leur création ; toute autre page : `watchPage(page)` avant de naviguer.

`auditerAccessibilite(page, { seuil?, dans?, exclure?, sansRegles? })` renvoie les violations WCAG 2.1 A
et AA d'axe-core, à partir de la gravité `serious` : `[{ regle, impact, description, aide, elements }]`.

```powershell
$env:E2E_CAPTURES_DIR='D:\chemin\captures'; pnpm e2e tests/courriers   # captures conservées ailleurs
```

Points que les lots modules peuvent tenir pour acquis :

- `api.raw.<verbe>` (y compris `api.raw.upload`) renvoie l'`APIResponse` de Playwright
  (`status()`, `json()`, `text()`, `body()`, `headers()`), sans jamais lever ;
- le client rendu par `apiAs()` est un `ApiClient` complet, `raw` compris ;
- le fichier d'`upload` est soit un chemin, soit `{ name, mimeType, buffer }` ;
- `loginAs` vide d'abord `localStorage` et `sessionStorage` (là où le web garde la session) ;
- les specs peuvent vivre dans des sous-dossiers (`tests/ged/espaces/x.spec.ts`, import
  `../../../fixtures`) : `testDir: './tests'` est parcouru récursivement ; le glob des seeds reste
  `tests/*/_helpers/global-seed.ts` (un seul niveau) ;
- `process.env.E2E_WORKER` et `process.env.E2E_CONNECTOR_FS_ROOT` sont posés par le global setup ;
- `process.env.E2E_ARCHIVES_PATH` (coffre ARCHIVES de la pile, `ARCHIVES_PATH` de l'API) est posé par le global setup ;
  `process.env.E2E_API_URL` (`http://127.0.0.1:<port>/api`) et `process.env.E2E_BASE_URL`
  (origine du web) par `playwright.config.ts`.
- **Compte à mot de passe à changer (`mustChangePwd`)** : `loginAs` et `apiAs` ne changent
  pas le mot de passe provisoire d'un compte. Un test le fait lui-même par l'API :
  `await (await apiAs(u, p)).post('auth/change-password', { currentPassword: p, newPassword: p2 })`.

### Specs qui modifient un état global : `*.global.spec.ts`

Un test qui change un réglage global de la pile (arrêt d'urgence des workflows, plafond global…)
fausserait les tests qui tournent en parallèle. Nommez son fichier `<nom>.global.spec.ts` : il est
exclu du projet principal `chromium` et tourne dans le projet `etat-global`, avec un seul worker,
APRÈS le projet principal (`dependencies`). Il doit remettre l'état global comme il l'a trouvé
(`afterAll`/`finally`). Conséquences : si un test du projet principal échoue, `etat-global` est
sauté (règle de Playwright) ; pour lancer un seul de ces fichiers sans rejouer toute la suite
principale : `pnpm e2e tests/workflows/arret.global.spec.ts --no-deps` (ou
`--project=etat-global --no-deps`).

## Environnement de la pile (vu par les tests)

Valeurs de test en clair dans `support/env.ts` et `support/stack/services.ts`, aucune vraie clé :

| Sujet                    | Valeur dans la pile                                                                                                                                                                                                                                                                                                   |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| IA                       | désactivée dans tous les espaces, aucune vraie clé ; `GED_AI_E2E_KEY` = clé factice du mode cloud simulé                                                                                                                                                                                                              |
| Écoute                   | API, web, PostgreSQL et e-mails sur 127.0.0.1 seulement (`API_HOST=127.0.0.1` pour l'API)                                                                                                                                                                                                                             |
| Connexion                | limites d'essais désactivées (`AUTH_LOGIN_IP_LIMIT=0`, `AUTH_LOGIN_ID_LIMIT=0`) : toute la suite part de la même adresse                                                                                                                                                                                              |
| Connecteurs GED          | `GED_CONNECTOR_KEY` = clé de test 32 octets base64 ; `GED_CONNECTOR_FS_ROOTS` = `.tmp/stack-<webPort>/connector-fs` (hors `ARCHIVES_PATH`, vidé à chaque montage neuf), exposé aux tests par `process.env.E2E_CONNECTOR_FS_ROOT` (et `CONNECTOR_FS_ROOT` de `support/`) ; aucune variable `GED_GOOGLE_*` / `GED_MS_*` |
| Collaboration temps réel | `API_INTERNAL_URL=http://127.0.0.1:<E2E_API_PORT>` au build ET au démarrage du web ; `NEXT_PUBLIC_COLLAB_WS_URL` absente (URL déduite de la page) ; `CORS_ORIGIN` vide                                                                                                                                                |
| Worker                   | `process.env.E2E_WORKER === '1'` dans les tests : le worker BullMQ de la pile tourne (sa ligne `Worker booted` est attendue au montage)                                                                                                                                                                               |
| E-mail                   | Mailpit de la pile, expéditeur `ne-pas-repondre@docupro-e2e.test`                                                                                                                                                                                                                                                     |
| `NODE_ENV`               | `production` pour l'API et le worker                                                                                                                                                                                                                                                                                  |

Paquets du workspace (`packages/*`, dont `packages/connectors`) : `turbo run build
--filter=@archivage/api --filter=@archivage/worker` reconstruit aussi leurs dépendances
(`dependsOn: ["^build"]`), à chaque montage et à chaque `restart`. Après un correctif dans un
paquet : `pnpm --filter @archivage/e2e e2e:restart api` (ou `worker`, ou `all` si les deux
l'importent) ; si le paquet est importé par le web (`packages/ui`, `types`, `editor`, `mailer`) :
`e2e:restart web` (l'empreinte du build web couvre ces paquets).

## Ce que fait le montage

1. Client Prisma généré s'il manque, puis en parallèle : PostgreSQL (conteneur `docupro-e2e-pg-<port>`, volume du même nom), Redis
   (`FLUSHDB` de la base de la pile, refusé hors de 127.0.0.1:6399), Mailpit (boîte vidée), build API + worker (`turbo run build`, cache), build web
   (`next build` dans `apps/web/.next-e2e-<webPort>`, seulement si les sources ou l'URL de l'API
   ont changé : Next 15 fige les rewrites `/api` au build). Le cache webpack est effacé après chaque
   build.
2. Base neuve `docupro_e2e` clonée de la base modèle `docupro_e2e_tpl` ; celle-ci n'est
   reconstruite (migrate deploy + `prisma/sql/analytics.sql` + seeds de référence) que si
   `packages/db/prisma` a changé.
3. API (`node apps/api/dist/main.js`), worker (`node apps/worker/dist/index.js`) et web
   (`next start`) lancés directement par `node`, détachés, journaux dans
   `apps/e2e/.tmp/stack-<webPort>/logs/`. Attente : `GET /api/health` (API), ligne
   `Worker booted` (worker), `/login` et `/api/health` à travers le proxy du web.
4. Administrateur, exploitant et second espace rendus utilisables, sessions écrites
   (`.auth/stack-<webPort>/`), seeds de module.

Arrêt : `taskkill /PID <pid> /T /F` sur les seuls PID de `state.json`, après vérification que leur
ligne de commande contient bien le chemin de la copie de travail (jamais d'arrêt par nom), puis
`docker stop` des conteneurs PostgreSQL et Mailpit de la pile. `pnpm --filter @archivage/e2e exec tsx support/cli.ts procs`
liste les processus restants de la copie de travail.

## Rapidité

- La suite est déjà parallèle (`fullyParallel`, 3 workers) : lancer tout un module en une commande est
  le plus simple. Plafond de la machine partagée : 3 workers Playwright par lot, au total.
- Pour des lancements séparés en même temps sur la même pile, montez-la d'abord (`e2e:up`) et donnez à
  chacun un nom et un seul worker :
  `E2E_RUN_NAME=a E2E_WORKERS=1 pnpm e2e tests/ged/espaces` (résultats dans `.tmp/runs/a/`). Sans nom,
  chaque lancement effacerait les résultats de l'autre. `*.global.spec.ts` reste à part.
- Préparez les données par l'API, pas par l'écran ; gardez la page déjà connectée (`page`, `openPage`)
  plutôt que `loginAs` (≈ 3 s), sauf si la connexion est l'objet du test.
- `newTenant()` coûte ≈ 1 à 2 s, `sharedAccount()` ≈ 3 à 5 s : ne les demandez que si le test en a besoin.
- `inspecterEcran` attend le calme du réseau : une fois par écran, à l'état final.

## Mesures (machine de développement, 28 cœurs)

Relevées le 2026-12-26 (du simple au double selon la charge de la machine) :

| Étape                                                        | Durée                                                                              |
| ------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| Builds seuls à froid (`e2e:build`, rien en cache)            | ≈ 6 min, dont API + worker ≈ 1 min 30 ; `next build` jusqu'à 8 min machine chargée |
| Montage neuf, builds à jour                                  | ≈ 45 s ; jusqu'à 5 min machine chargée                                             |
| Base modèle à reconstruire (`packages/db/prisma` changé)     | ≈ 20 s de plus                                                                     |
| `pnpm e2e tests/smoke` (34 tests) sur une pile gardée montée | ≈ 1 min 10                                                                         |
| `pnpm e2e tests/smoke` complet (monte, teste, arrête)        | ≈ 2 min 10                                                                         |
| `e2e:restart api` (build turbo + redémarrage)                | ≈ 1 min                                                                            |

Boucle conseillée pour un lot module : `e2e:up` une fois, puis `pnpm e2e tests/<module>` ; après un
correctif API, `e2e:restart api` (≈ 1 min) ; pour corriger du code web en boucle, une pile en
`E2E_WEB_MODE=dev`.

## Pièges connus

- **pgvector obligatoire.** La migration `20261120120000_add_ged_ia_foundations` exécute
  `CREATE EXTENSION vector` : le PostgreSQL 18 installé sur la machine ne l'a pas, d'où le mode
  `docker` par défaut (image pgvector). `E2E_PG_MODE=local` échoue avec un message explicite.
- **Pas de `prisma db push`.** Après `migrate deploy`, l'écart restant avec le schéma Prisma est
  minime (actions ON DELETE de quelques clés étrangères, index HNSW posé en SQL brut) ; `db push`
  supprimerait l'index HNSW de `ged_chunk`. La procédure de `docs/deploiement-windows.md` §3.B
  (push) date d'avant l'arrivée de `analytics_target` dans les migrations.
- **Port 5000.** Pris par un processus système sur la machine : `ensure-single-dev.mjs` et
  `ensure-no-dev.mjs` lisent désormais `ARCHIVAGE_WEB_PORT` (défaut 5000). La pile E2E ne passe
  pas par ces scripts : elle lance `next` directement, avec son propre dossier de sortie
  (`ARCHIVAGE_WEB_DIST_DIR`, lu par `next.config.mjs`), ce qui ne touche jamais au `.next` du
  développeur.
- **Fichiers suivis réécrits par Next.** Avec un dossier de sortie autre que `.next`, `next build`
  et `next dev` réécrivent `apps/web/next-env.d.ts` et `apps/web/tsconfig.json`, et
  `copy-pdfjs-assets` réécrit les LICENSE de `public/pdfjs` : la pile les remet octet pour octet
  (date comprise) après chaque build et démarrage. Si un arrêt brutal en laisse un modifié :
  `git checkout -- apps/web/next-env.d.ts apps/web/tsconfig.json apps/web/public/pdfjs`.
- **Pourquoi un `next build` ?** Le journal `build-web.log` (et la console) donne les fichiers
  modifiés qui l'ont déclenché. La vérification de types du build est sautée
  (`ARCHIVAGE_WEB_SKIP_TYPECHECK=1`, lu par `next.config.mjs`) : le typage reste vérifié par le
  build et le lint du web.
- **Rewrites figés au build.** En mode prod, changer `E2E_API_PORT` impose un `next build` (fait
  automatiquement : l'URL de l'API entre dans l'empreinte du build).
- **Client Prisma.** Généré seulement s'il manque : sous Windows, la DLL du moteur est verrouillée
  tant qu'une API tourne, `prisma generate` échouerait.
- **`NODE_ENV=production`** pour l'API et le worker : `test` désactiverait le consommateur
  d'événements Docu-Flow et les purges planifiées de l'assistant.
- **Base non remise à zéro sur une pile réutilisée** : les tests doivent créer leurs données avec
  `uniq()` et ne jamais compter sur une base vide.
- **`getByRole('alert')` ambigu** : Next pose sur chaque page un `role="alert"` vide
  (`#__next-route-announcer__`). Filtrer : `getByRole('alert').filter({ hasText: '…' })`.
- **Docker Desktop redémarré** : la pile perd PostgreSQL et Redis (journaux du worker pleins de
  `ECONNRESET`). `e2e:down` puis remonter ; le conteneur Redis a `--restart unless-stopped`.
- **Démarrage de l'API ≈ 40 s** à froid (chargement des modules Nest sous Windows) : c'est l'étape
  la plus longue d'un `restart api`.
- **`networkidle`** : utilisable sur les pages actuelles, mais une page qui interroge l'API en
  continu (moins de 500 ms entre deux requêtes) ne l'atteindrait jamais ; préférer l'attente d'un
  élément ou d'une réponse précise.
