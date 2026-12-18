# Runbook de reprise : installation existante vers le premier tenant

Objet : faire passer une installation DocuPro existante (une seule organisation, fichiers à plat sous
`ARCHIVES`) au socle multi-tenant, en la rangeant dans le **premier tenant** (identifiant 1, identifiant
court `principal`). Exigences couvertes : FR-045 à FR-052, SC-003 et SC-005 de
`specs/003-socle-multi-tenant/spec.md`.

L'outil est dans `apps/api/src/cli/reprise/`. Il ne démarre ni l'API ni le worker, ne lance jamais de
sauvegarde et n'envoie aucun e-mail ni aucune notification (FR-051).

## 1. Prérequis

1. **Fenêtre d'arrêt** : API, worker et tout autre client de la base arrêtés avant de commencer (voir
   le paragraphe 6). L'outil ne contrôle pas cet arrêt.
2. **Sauvegarde complète de moins de 24 h** (FR-050), faite par l'exploitant avant l'arrêt :
   - base : `pg_dump` (ou la sauvegarde habituelle du site) ;
   - fichiers : copie ou instantané du dossier `ARCHIVES` (y compris `.keys`, la clé de scellement).
   L'outil exige une **attestation** et la vérifie, il ne sauvegarde rien lui-même :
   `--backup-file <chemin>` (fichier existant, non vide, modifié depuis moins de 24 h) ou
   `--backup-at <ISO 8601>` (horodatage déclaré, ni futur ni de plus de 24 h, par exemple
   `2026-12-18T22:30:00Z`). Sans attestation valide, `--confirm` refuse de démarrer et ne modifie rien.
3. **Base et racine désignées explicitement** : `--database-url` (ou la variable `DATABASE_URL`) et
   `--archives-root` (la valeur d'`ARCHIVES_PATH` de l'installation). Il n'existe aucune valeur par défaut.
4. Dépendances installées et paquets construits (`pnpm install --frozen-lockfile`,
   `pnpm --filter @archivage/db prisma:generate`, `pnpm --filter "@archivage/api^..." build`).
5. Un dossier de rapports inscriptible (`--report-dir`, défaut `./rapports-reprise`) : il reçoit le
   rapport et le journal des déplacements. Le placer **hors** de `ARCHIVES` et, en production, **hors du dépôt** (`--report-dir`, par exemple `D:\reprise-rapports`) : les rapports contiennent des identifiants (`rapports-reprise/` est ignoré par Git, mais le dossier hors dépôt reste l'option recommandée).
6. Espace disque : les déplacements se font par renommage (instantané) sur un même volume ; **même
   volume recommandé** pour `ARCHIVES` et ses sous-dossiers. En cas de volumes différents, prévoir l'espace
   d'une copie temporaire du plus gros fichier ; pour un dossier copié (dépôts d'acquisition), le décompte et
   la taille des fichiers copiés sont contrôlés avant de retirer la source, sinon l'opération s'arrête sans
   supprimer la source.

## 2. Commandes

Depuis la racine du dépôt (Windows : adapter les chemins) :

```
# 1) Aperçu : ne modifie ni la base ni les fichiers (c'est le mode par défaut)
pnpm --filter @archivage/api reprise --dry-run --archives-root D:\ARCHIVES --database-url <url> --report-dir D:\reprise-rapports

# 2) Exécution (après arrêt de l'API et du worker, et sauvegarde)
pnpm --filter @archivage/api reprise --confirm --archives-root D:\ARCHIVES --database-url <url> --report-dir D:\reprise-rapports --backup-file D:\sauvegardes\docupro-20261218.dump
```

Options utiles : `--tolerate-missing-files` (poursuivre malgré des fichiers référencés introuvables,
signalés dans le rapport), `--verify-sample <N>` (contrôle SHA-256 sur environ N fichiers ; les fichiers
scellés sont toujours contrôlés), `--no-content-checksum` (ne pas comparer l'empreinte du contenu des
tables), `--undo-journal <fichier>` (voir le paragraphe 4).

Codes de sortie : `0` réussite ou « rien à faire » ; `1` échec, annulation ou écart constaté ;
`2` refus de démarrer (attestation, arguments, conflit de fichiers, fichier manquant sans tolérance) ;
`3` terminé avec anomalies (fichiers manquants tolérés ; en aperçu, conflits ou manquants relevés).

## 3. Déroulé de `--confirm`

1. Contrôle de l'attestation de sauvegarde (rien n'est lu ni modifié en cas de refus).
2. Instantané « avant » : décomptes de **toutes** les tables (liste prise dans le catalogue PostgreSQL),
   empreinte du contenu de chaque table, comptes, références de fichiers, scellés.
3. Plan à blanc des déplacements. Un **conflit** (fichier présent aux deux emplacements avec un contenu
   différent) ou un fichier manquant (sans `--tolerate-missing-files`) arrête la reprise avant tout changement.
4. Déplacement des fichiers vers `ARCHIVES/1/` avec empreinte SHA-256 avant et après chaque fichier :
   - les fichiers de `document_file` : `ARCHIVES/<id><ext>` vers `ARCHIVES/1/<id><ext>` ;
   - `ARCHIVES/collab`, `ARCHIVES/_branding`, `ARCHIVES/_courriers-scans` vers `ARCHIVES/1/...` ;
   - les dépôts d'acquisition `ARCHIVES/_incoming/<lot>` vers `ARCHIVES/1/_incoming/<lot>` ;
   - `ARCHIVES/.keys` (clé de scellement) **reste à la racine** : elle est commune à l'installation.
   Chaque déplacement est inscrit au journal (`reprise-AAAAMMJJ-HHMMSS-journal.jsonl`, une ligne JSON par opération).
5. Migration `20261218120000_multi_tenant` (par défaut `prisma migrate deploy` en processus fils, qui
   applique aussi les migrations plus récentes en attente) ; si elle est déjà appliquée, simple contrôle.
6. Réécriture de `mail_scanned_document.file_path` (ancien dossier `_courriers-scans` vers le dossier du
   tenant) en **une seule transaction**.
7. Instantané « après », comparaison table par table (lignes du premier tenant = lignes d'avant, aucune
   ligne hors du premier tenant, contenu identique), contrôle d'ouverture de chaque fichier déplacé,
   contrôle des scellés (contenu et signature), conservation des identifiants et mots de passe.
8. Rapport `reprise-AAAAMMJJ-HHMMSS.json` et `.md` dans le dossier de rapports (FR-046).

Écarts attendus et justifiés dans le rapport : tables créées par la migration (`tenant` : 1 ligne ;
`account` : une ligne par utilisateur existant ; `tenant_suspension`, `account_token`,
`tenant_invitation`, `platform_audit`, `scan_agent_key`, `connector_root` : vides). Toute autre
différence de décompte est un écart (code de sortie 1).

**Idempotence** : relancée après succès, la reprise ne déplace rien, ne crée aucun doublon et rend
« rien à faire » (code 0). Elle exige quand même l'attestation de sauvegarde en `--confirm`. Après
la reprise, d'autres tenants peuvent exister : le contrôle compare alors les lignes du tenant 1.

## 4. Interruption, échec et retour arrière

- **Erreur ou interruption (Ctrl+C) avant la fin de l'étape 6** : l'outil annule les déplacements déjà
  faits d'après le journal (fichiers remis à leur place, doublons identiques recréés). La migration étant
  tout ou rien, un échec de migration ne laisse rien en base : l'installation est exactement comme avant.
  Le rapport indique `echec-annule` (code 1). Si l'échec survient après la migration, la base reste
  migrée (la migration est rejouable) et les fichiers sont revenus à leur ancien emplacement : relancer
  la reprise une fois la cause corrigée.
- **Coupure brutale (processus tué, machine éteinte)** : relancer simplement `--confirm` (chaque
  déplacement est rejouable : « déjà en place », « dédoublonné »), ou remettre les fichiers à leur place
  avec `--undo-journal <journal.jsonl> --archives-root <ARCHIVES>` (ne touche pas la base).
- **Écart constaté après validation** (code 1, `ecart`) : ne rien rejouer à l'aveugle ; lire le rapport.
- **Retour arrière complet** (base comprise) : restaurer la **sauvegarde attestée** de la base
  (`pg_restore` ou procédure du site) et de `ARCHIVES`, puis redémarrer l'ancienne version de
  l'application. L'outil n'annule pas une migration déjà validée.

## 5. Avant le redémarrage

1. **Vidage des files** : les tâches de fond lisent le tenant dans la donnée du job ; un job posé avant la
   reprise n'en porte pas et serait refusé (`MissingJobTenantError`, job non rejoué). Avec API et worker
   arrêtés, vider les files BullMQ de Redis avant de redémarrer :
   - files : `acquisition`, `courriers-reminders`, `wf-timers`, `wf-deadlines`, `wf-events`,
     `ged-connector-sync`, `ged-whatsapp-inbound`, `ged-governance`, `ged-embedding`, `ged-ai` ;
   - si Redis est dédié à DocuPro : `redis-cli -u <REDIS_URL> FLUSHDB` ; sinon supprimer les clés
     `bull:<file>:*` de chacune de ces files (par exemple
     `redis-cli -u <REDIS_URL> --scan --pattern "bull:acquisition:*"` puis `DEL` sur le résultat) ;
   - les tâches périodiques sont recréées par le worker au démarrage (`upsertJobScheduler`) ; les
     travaux ponctuels perdus (par exemple un lot d'acquisition en cours de traitement) sont à relancer
     depuis l'application.
2. **Jetons** : les anciens jetons de connexion ne sont plus acceptés (le jeton porte désormais le
   compte et le tenant). **Tous les utilisateurs doivent se reconnecter** : les prévenir avant la
   fenêtre d'arrêt. Leur identifiant et leur mot de passe sont inchangés.
3. **Aucun e-mail ni notification** n'est émis par la reprise. Les comptes repris n'ont **aucune adresse
   prouvée** : l'ancienne adresse devient l'adresse de contact (FR-054) ; les utilisateurs pourront
   prouver une adresse plus tard depuis leur profil.
4. **Premier compte exploitant (FR-051)** : la reprise ne le crée pas ; son rapport signale
   `no-operator-account` tant qu'il n'existe pas. Commande dédiée (ne lance pas le seed complet) :

   ```
   # mot de passe de 12 à 72 caractères, lu dans une variable d'environnement (jamais en argument)
   $env:OPERATEUR_MDP = "<mot de passe provisoire>"
   pnpm --filter @archivage/api create-operator --confirm --login <identifiant> --password-env OPERATEUR_MDP --database-url <url>
   ```

   Sans `--confirm` : aperçu. Elle crée uniquement un compte (qualité exploitant, changement de mot de
   passe imposé à la première connexion, aucune appartenance, aucune adresse, aucun e-mail ni
   notification) et une ligne du journal de la plateforme (`operator.create`, acteur nul). L'identifiant
   est libre : 3 à 100 caractères, sans espace ni forme d'adresse e-mail. Relancée, elle rend « rien à
   faire » (code 0) si le compte existe et est exploitant ; un identifiant pris (sans égard à la casse)
   par un compte non exploitant est refusé (code 2). Le mot de passe n'est ni affiché ni journalisé.
   Le seed (`packages/db/prisma/seed.ts`) crée aussi un exploitant (`operateur`), mais il réaffirme en
   plus le compte `admin`, le rôle système et ses permissions de menu et ajoute des référentiels de
   démonstration : ne pas le lancer sur une installation en service.
5. Vérifier le rapport (aucune anomalie `error`), l'ouverture de quelques documents, d'un document scellé
   et d'un courrier scanné, avant de rouvrir l'accès.

## 6. Fenêtre d'arrêt, durée et verrous

**Arrêt obligatoire de l'API et du worker pendant toute la reprise.** La migration ajoute des clés
étrangères et crée des index **non concurrents** sur toutes les tables métier : elle prend des verrous
exclusifs ou partagés sur ces tables pendant toute sa durée (une seule transaction, tout ou rien), et les
fichiers ne doivent pas bouger pendant leur déplacement.

Fenêtre recommandée (SC-005 : 8 heures au maximum pour la plus volumineuse installation en service) :
sauvegarde, arrêt, reprise, vérification du rapport, redémarrage. Les durées ci-dessous sont **mesurées
sur une base jetable** (PostgreSQL 18, poste de développement, base de 81 Mo) ; les valeurs pour une
installation en service sont des **extrapolations**, à confirmer par un essai sur une copie.

| Étape | Mesure sur la base jetable | Extrapolation prudente |
|---|---|---|
| Migration (verrous) | 1,0 s pour 100 000 lignes dans chacune de 4 tables (document, version, fichier, journal de navigation), soit environ 400 000 lignes ; rejeu sans effet : 0,4 s | environ 2,5 microsecondes par ligne et par table concernée ; pour 50 millions de lignes, de l'ordre de 2 minutes ; compter 10 fois plus par prudence (20 à 30 minutes) |
| Instantané « avant » (décomptes et empreintes de contenu des tables) | 3,8 s | proportionnel au volume ; doublé pour l'instantané « après » |
| Plan des déplacements | 5,8 s pour 100 000 références (tous fichiers absents sur la base d'essai) | proportionnel au nombre de fichiers ; plus la lecture des fichiers pour le SHA-256 |
| Déplacement | renommage sur un même volume : négligeable | copie entre volumes : débit du disque |
| Contrôle SHA-256 (avant et après chaque fichier) | environ 700 Mo/s en mémoire sur le poste d'essai (débit du disque en pratique) | volume x 2 / débit du disque ; par exemple 2 To à 150 Mo/s : environ 7 h pour les deux passes, d'où `--verify-sample` au-delà |

Pour les très gros volumes, réduire le contrôle avec `--verify-sample <N>` (les fichiers scellés restent
toujours contrôlés) ; un contrôle d'ouverture (lecture du premier octet) est toujours fait sur tous les
fichiers déplacés. La durée de la migration est reportée dans le rapport (« durée des verrous »).

## 7. Contenu du rapport (FR-046)

Décomptes avant et après pour chaque table, empreinte du contenu, fichiers (déplacés, déjà en place,
manquants, conflits, dédoublonnés, volume en octets, contrôles SHA-256 et d'ouverture, fichiers à plat non
référencés laissés en place), documents scannés (chemins réécrits), scellés (contenu conforme avant et
après, signature), comptes (créés, identifiants conservés, identifiants ayant la forme d'une adresse
e-mail, groupes d'identifiants ne différant que par la casse, collisions d'identifiant, utilisateurs sans
adresse e-mail), durée de chaque phase et de la migration, anomalies classées `error`, `warning`, `info`.
