# Scénarios E2E : GED (lot 3)

Module GED : espaces documentaires, éditeur collaboratif, fiche document (versions, cachet serveur,
droits), recherche IA, gouvernance, connecteurs et réglages IA.

Conventions :
- Identifiants : GED-01 à GED-05 parcours de bout en bout ; GED-10 à GED-19 espaces ; GED-20 à GED-29
  fiche document, versions, cachet, droits ; GED-30 à GED-39 éditeur et rédaction ; GED-40 à GED-44
  recherche IA ; GED-45 à GED-49 gouvernance ; GED-50 à GED-59 connecteurs et réglages IA.
- Priorités : P1 critique, P2 important, P3 confort. La colonne Spec est relative à `apps/e2e`.
- Chaque test Playwright porte l'identifiant de son scénario dans son titre ; un identifiant peut
  couvrir plusieurs tests (nominal, erreurs de saisie, refus).
- Aucun fournisseur IA ni OAuth réel : la pile E2E tourne IA désactivée et sans identifiants
  d'application OAuth ; ces fonctions sont testées par leurs états « non configuré » et leurs refus
  propres, et par ce qui marche sans IA (repli plein texte, tableau de bord, modèles de rédaction).
- Chaque test crée ses données par l'API avec `uniq()` ; les utilisateurs restreints sont créés par
  `tests/ged/_helpers/users.ts` (rôle portant les seules clés de menu voulues) et, quand un profil
  (compte-groupe) est nécessaire, par les aides `createActorUser`, `createSpaceUser`, `createEditorUser`.

## Parcours de bout en bout et espaces documentaires


Règle codée rappelée pour la lecture des scénarios : une publication d'espace se lit SANS appartenance mais AVEC une session et le menu « Espaces » (`spaces.controller.ts:38-51`, docs/ged-espaces.md §4.2). Aucune route anonyme n'existe : le « public » d'une publication est l'ensemble des utilisateurs authentifiés porteurs du menu.

### Parcours GED

| Id | Scénario | Préconditions | Étapes | Résultat attendu | Priorité | Spec |
| --- | --- | --- | --- | --- | --- | --- |
| GED-01 | Parcours complet : espace, document de l'éditeur, version, cachet, publication, lecture, dépublication | Administrateur connecté ; pile sans clé IA ; coffre ARCHIVES inscriptible (clé de scellement créée au premier usage) | 1. `/espaces` → « Nouvel espace » (Partagé). 2. Lien « Nouveau document » → `/editeur/nouveau?spaceId=` → titre → « Créer le document ». 3. Saisir du texte, attendre « Connecté · Enregistré ». 4. « Enregistrer une version » avec résumé. 5. Fil d'Ariane « #id » → onglet « Versions ». 6. « Sécurité et conformité » → « Vérifier maintenant » → « Apposer le cachet ». 7. Détail de l'espace : « Documents (1) ». 8. « Publier » avec un slug. 9. Lecture anonyme puis authentifiée non membre. 10. « Dépublier » (boîte de confirmation) puis relire l'adresse | Comme avant ; messages « Espace « … » publié » et « Espace « … » dépublié » ; après dépublication « Cet espace n’existe pas ou n’est plus publié. » et 404 | P1 | tests/ged/parcours/parcours-ged.spec.ts |
| GED-02 | Fonctions IA sans service configuré | Pile sans clé IA ; document de l'éditeur créé par l'API | `POST /governance/analyze {documentIds}` ; `POST /semantic-search {query}` ; `POST /semantic-search/ask {question}` | 202, `aiEnabled: false`, message « IA désactivée… », document non validé ignoré (`queued + ignored = 1`) ; recherche et question : 200, `mode: 'fulltext'` (repli plein texte), aucune erreur | P2 | tests/ged/parcours/parcours-ged.spec.ts |
| GED-03 | Un membre « Contribution » crée et édite son document, sans pouvoir le sceller | Espace Collaboration de l'administrateur ; utilisateur avec menu « Espaces » et compte-groupe, membre Contribution | Détail de l'espace (pas de « Modifier » ni « Publier ») → « Nouveau document » → titre → éditeur → saisie → « Enregistrer une version » → fiche, onglet « Sécurité et conformité » | Éditeur en écriture (créateur = niveau Modification), version 2 créée, document listé dans l'espace ; « Niveau Archivistique requis pour apposer un cachet », pas de bouton, `POST /documents/:id/seal` = 403 | P2 | tests/ged/parcours/parcours-ged.spec.ts |
| GED-04 | Un contributeur ne modifie pas le document d'un autre membre (décision Q3 du 2026-11-22) | Espace Collaboration, deux membres Contribution ; document créé par le premier (`POST /collab/documents`, session `write` pour lui) | Le second : session de l'éditeur, `POST` versions, import DOCX, indexation ; ouverture de l'éditeur | Session `read` ; 403 sur version, import et indexation ; versions `[1]` inchangées ; écran « Contenu du document (lecture seule) » non éditable, « Lecture seule », pas de « Enregistrer une version » | P2 | tests/ged/parcours/parcours-ged.spec.ts |

### Liste des espaces (`/espaces`)

| Id | Scénario | Préconditions | Étapes | Résultat attendu | Priorité | Spec |
| --- | --- | --- | --- | --- | --- | --- |
| GED-10 | Liste nominale, recherche, filtre de type, lien vers le détail | Deux espaces de l'administrateur (Partagé avec description, Collaboration) | Rechercher par préfixe ; filtrer « Collaboration » ; rechercher un texte absent ; cliquer un libellé | Lignes avec type, « Non publié », « Propriétaire », description ; le filtre ne garde que la Collaboration ; « Aucun espace ne correspond à ce filtre. » ; le lien ouvre `/espaces/<id>` | P2 | tests/ged/espaces/liste.spec.ts |
| GED-11 | Liste vide | Utilisateur avec menu « Espaces », sans aucun espace | Ouvrir `/espaces` ; « Nouvel espace » de l'état vide | `GET /spaces` = `[]` ; « Aucun espace » et son explication ; deux boutons de création ; la modale s'ouvre | P2 | tests/ged/espaces/liste.spec.ts |

### Création, modification, suppression

| Id | Scénario | Préconditions | Étapes | Résultat attendu | Priorité | Spec |
| --- | --- | --- | --- | --- | --- | --- |
| GED-12 | Cycle de vie d'un espace par l'interface | Administrateur | Créer, modifier, supprimer | Messages « Espace « X » créé / modifié / supprimé » ; suppression confirmée ; `GET /spaces/:id` = 404 | P1 | tests/ged/espaces/creation.spec.ts |
| GED-70 | Libellé d'espace actif unique | Un espace | Créer le même libellé (casse différente), API et écran ; supprimer puis recréer | 409 « Un espace actif porte déjà ce libellé » ; réutilisable après suppression | P2 | tests/ged/espaces/creation.spec.ts |
| GED-13 | Erreurs de saisie | Administrateur | Écran : « Créer l'espace » sans libellé puis avec des espaces seuls, puis « Annuler ». API : libellé vide/blanc/201 caractères, nature 3, nature 7, nature absente, champ inconnu (`publicationSlug`) ; `PATCH` vide | « Saisissez un libellé », aucune requête POST ; API 400 à chaque cas, rien créé ; `PATCH {}` = 400 « Aucune modification fournie » | P2 | tests/ged/espaces/creation.spec.ts |

### Détail : membres et documents

| Id | Scénario | Préconditions | Étapes | Résultat attendu | Priorité | Spec |
| --- | --- | --- | --- | --- | --- | --- |
| GED-14 | Membres : ajout, changement de droit, retrait | Espace Partagé ; utilisateur avec compte | Ajouter, changer le droit, retirer (un geste) | Messages nommant le membre ; « Aucun membre » avant et après | P1 | tests/ged/espaces/membres.spec.ts |
| GED-15 | Documents : rattacher puis détacher | Document archivé ; espace | Rattacher ; détacher (un geste) | « Document rattaché » ; détachement nommant le document, non supprimé ; « Aucun document » | P1 | tests/ged/espaces/documents.spec.ts |
| GED-67 | Rattachement réservé aux documents archivés | Deux espaces ; document non validé | `POST /spaces/:id/documents` avant puis après validation | 409 « Seuls les documents archivés (validés)… » puis rattachement | P1 | tests/ged/parcours/parcours-ged.spec.ts |

### Publication

| Id | Scénario | Préconditions | Étapes | Résultat attendu | Priorité | Spec |
| --- | --- | --- | --- | --- | --- | --- |
| GED-16 | Publier, lire en non-membre authentifié, dépublier | Espace Partagé avec un document | Publier ; lire ; dépublier par la fenêtre « Dépublier cet espace ? » | Lien public actif puis « Cet espace n’existe pas ou n’est plus publié. » | P1 | tests/ged/espaces/publication.spec.ts |
| GED-17 | Erreurs de publication | Espaces de l'administrateur | Privé ; adresse prise ; adresse invalide ou trop courte à l'écran ; adresses dérivées identiques | Refus expliqués (sous le champ pour l'adresse), aucun envoi si invalide ; adresse dérivée suffixée | P2 | tests/ged/espaces/publication.spec.ts |
| GED-18 | Lecture publique refusée : slug inconnu, jamais publié, mal formé, visiteur anonyme | Une publication active | Ouvrir les adresses | « Cet espace n’existe pas ou n’est plus publié. » ou « L’adresse de l’espace publié est invalide. », lien « Retour aux espaces » | P1 | tests/ged/espaces/lecture-publique.spec.ts |

### Refus

| Id | Scénario | Préconditions | Étapes | Résultat attendu | Priorité | Spec |
| --- | --- | --- | --- | --- | --- | --- |
| GED-19 | Refus : sans menu, membre Lecture, non-membre | Utilisateurs correspondants | Ouvrir les écrans ; appeler l'API | Sans menu : « Accès refusé » à l'entrée du menu, message de la page sur une fiche ; API 403/404 avec leur message | P1 | tests/ged/espaces/refus.spec.ts |

## Fiche document, versions, cachet serveur et droits


Données de test : chaque scénario crée son document PDF par l'API (`tests/ged/_helpers/documents.ts`,
`createPdfDocument`) : dépôt d'un PDF dans la file « Documents scannés », puis courrier Départ qui le
promeut en document GED (version 1, empreinte SHA-256 posée, binaire au coffre). Les utilisateurs de test
sont créés par `createRestrictedUser` / `createActorUser` (compte-acteur nécessaire pour recevoir un droit).

### Fiche document (`/documents/:id`)

| Id | Scénario | Préconditions | Étapes | Résultat attendu | Priorité | Spec |
|---|---|---|---|---|---|---|
| GED-20 | Consulter la fiche d'un document | Document PDF créé par l'API ; administrateur connecté | Ouvrir `/documents/:id` ; vérifier en-tête, badge de droits, onglets, onglet Information ; « Visualiser le document » ; onglet Historique | Titre « Document #id », « Vos droits : Archivistique », 8 onglets (Information, Indexation, Cycle de vie, Accès par utilisateur, Accès par profil, Sécurité et conformité, Versions, Historique) ; libellé affiché ; « Ce document n'a pas de type » ; le binaire courant est servi (200) dans le tiroir « Aperçu du document » ; l'historique montre « Consultation du document » | P1 | `tests/ged/documents/fiche.spec.ts` |
| GED-21 | Identifiant de document inexistant ou invalide | Aucun document 999999999 | API `GET /documents/999999999` et ses onglets ; `GET /documents/abc` ; `GET /documents/99999999999` ; écran `/documents/999999999` puis `/documents/abc`, « Retour à la recherche » | 404 « Document introuvable » (fiche, versions, droits, cachet, intégrité, historique, cycle de vie) ; 400 pour `abc` ; refus propre (400/404, pas 500) hors bornes INT4 (test séparé en `test.fixme` « lot transverse : ANO-GED-07 ») ; écran « Document introuvable » sans onglet ni erreur JS ; retour sur `/search` | P2 | `tests/ged/documents/fiche.spec.ts` |
| GED-69 | Fiche document en arabe | Langue `ar` | Ouvrir `/documents/:id` | `dir=rtl`, titre et onglets arabes | P3 | tests/ged/documents/fiche.spec.ts |
| GED-65 | Fiche ou versions illisibles | Réponses 500 simulées | Ouvrir la fiche puis « Versions » ; « Réessayer » | Message d'échec (jamais « introuvable » ni « Aucune version »), puis contenu | P2 | tests/ged/documents/fiche.spec.ts |

### Onglet « Versions »

| Id | Scénario | Préconditions | Étapes | Résultat attendu | Priorité | Spec |
|---|---|---|---|---|---|---|
| GED-22 | Lister les versions et déposer une nouvelle version | Document PDF v1 | Onglet Versions ; « Nouvelle version » ; joindre un PDF, saisir un résumé ; « Créer la version » | v1 « Courante » « Création » ; bouton de création désactivé sans fichier ; message « Version 2 créée » ; v2 « Courante » « Modification » avec le résumé, v1 n'est plus courante ; empreintes distinctes ; dépôt tracé au journal | P1 | `tests/ged/documents/versions.spec.ts` |
| GED-22 | Erreurs de dépôt d'une version | Document PDF v1 | API : redéposer le même PDF ; déposer un faux PDF ; corps sans fichier ; document inconnu ; écran : redéposer le même PDF | 409 « Contenu identique à la version courante » ; 400 « Seuls les fichiers PDF sont acceptés » ; 400 « Aucun fichier reçu (ou fichier vide) » ; 404 ; aucune version ajoutée ; à l'écran, message d'erreur lisible et modale restée ouverte | P2 | `tests/ged/documents/versions.spec.ts` |
| GED-23 | Restaurer une version antérieure | Document avec v1 et v2 (v2 courante) | Onglet Versions ; « Restaurer » sur la v1 ; confirmer | Pas de bouton Restaurer sur la courante ; confirmation « Restaurer la version 1 ? » ; message « Version 1 restaurée en version 3 » ; v3 « Courante », « Restauration », « Restaurée depuis la v1 » ; 3 versions conservées ; contenu de la v3 identique octet pour octet à la v1 | P1 | `tests/ged/documents/versions.spec.ts` |
| GED-23 | Erreurs de restauration | Deux documents A et B | API : restaurer la version courante ; une version inconnue ; une version du document B sous A ; corps avec un champ inconnu | 409 « Cette version est déjà la version courante » ; 404 « Version introuvable » ; 404 ; 400 (schéma strict) sans nouvelle version | P2 | `tests/ged/documents/versions.spec.ts` |
| GED-24 | Télécharger le contenu d'une version | Document avec v1 et v2 de contenus connus | API : contenu de v1 et de v2 ; fichier de v1 sous v2, fichier inconnu, document inconnu ; écran : « Ouvrir » sur la v1 | 200, `application/pdf`, `inline`, octets identiques au dépôt (versions immuables) ; 404 pour chaque combinaison incohérente ; à l'écran, binaire récupéré (200) et ouvert dans un nouvel onglet, aucun message d'erreur | P2 | `tests/ged/documents/versions.spec.ts` |
| GED-66 | Cachet serveur illisible | Réponse 500 simulée | « Sécurité et conformité » ; « Réessayer » | Aucun verdict ni bouton de scellement, puis « Non scellé » | P2 | tests/ged/documents/cachet.spec.ts |

### Onglet « Sécurité et conformité »

| Id | Scénario | Préconditions | Étapes | Résultat attendu | Priorité | Spec |
|---|---|---|---|---|---|---|
| GED-25 | Vérifier l'intégrité d'un document | Document PDF jamais vérifié | API : état d'intégrité ; écran : onglet Sécurité, « Vérifier maintenant » ; API : seconde vérification ; onglet Historique ; document inconnu | Empreinte de référence = SHA-256 du PDF déposé, « Jamais vérifié », « Non scellé » ; message « Intégrité conforme. », badge « Conforme », « Empreinte conforme » ; second passage `integrityOk: true`, statut `ok` ; journal « Intégrité vérifiée — conforme » ; 404 sur document inconnu | P1 | `tests/ged/documents/cachet.spec.ts` |
| GED-26 | Apposer, vérifier et renouveler le cachet serveur | Document PDF non scellé ; aucune `SEALING_KEY_PATH` dans la pile E2E | API : clé publique ; écran : « Apposer le cachet » ; API : état du cachet ; déposer une nouvelle version ; recharger ; renouveler ; Historique | Clé `Ed25519` créée sans configuration, PEM publié, empreinte = SHA-256 du DER ; « Cachet apposé. », « Scellé et intact », « Authentique », « Inchangées », bouton « Renouveler le cachet » ; état `signatureValid`, `contentMatches`, `timestampMatches` vrais, clé connue ; après nouvelle version « Contenu modifié depuis » et alerte « Nouvelle version depuis le scellement » ; après renouvellement contenu de nouveau couvert ; journal « Cachet serveur apposé » puis « renouvelé » | P1 | `tests/ged/documents/cachet.spec.ts` |
| GED-26 | Refus propres du cachet | Aucun document 999999999 | API : `GET` et `POST /documents/999999999/seal` ; `POST /documents/abc/seal` | 404 « Document introuvable » ; 400 | P3 | `tests/ged/documents/cachet.spec.ts` |

### Onglets « Accès par utilisateur / par profil » et refus d'accès

| Id | Scénario | Préconditions | Étapes | Résultat attendu | Priorité | Spec |
|---|---|---|---|---|---|---|
| GED-27 | Accorder puis retirer un droit nominatif | Document PDF ; utilisateur avec compte-acteur | Onglet « Accès par utilisateur » ; choisir l'utilisateur et « Consultation » ; « Accorder » ; ouvrir la fiche en son nom (API) ; retirer le droit (confirmation) | « Aucun droit explicite » au départ ; « Denied » jamais proposé ; « Droit accordé. », ligne « Consultation / Sans limite » ; le bénéficiaire ouvre la fiche au niveau 2 ; « Droit retiré. », liste vide. Avant de confirmer, le pointeur quitte l'icône : son infobulle recouvre le bouton « Retirer » de la confirmation (défaut signalé, `AccessTab.tsx` hors lot) | P1 | `tests/ged/documents/acces.spec.ts` |
| GED-27 | Droits par profil et erreurs de saisie de l'octroi | Document PDF ; utilisateur avec profil | API : accorder « Modification » au profil deux fois ; onglet « Accès par profil » ; octrois invalides (Denied, niveau 99, acteur/profil inconnus, deux ou zéro bénéficiaire, date mal formée) ; retrait inconnu ; document inconnu | Octroi idempotent (même ligne) et visible dans l'onglet profil ; 400 avec message explicite pour chaque saisie invalide ; 404 « Droit introuvable » ; 404 document ; seul le droit par profil subsiste | P2 | `tests/ged/documents/acces.spec.ts` |
| GED-60 | Restaurer un texte natif depuis la fiche, éditeur ouvert dans un autre navigateur | Document texte avec versions 2 et 3 et une saisie non versionnée | Fiche > « Versions » > « Restaurer la version 2 » | Route collaborative (201) ; « Version 2 restaurée en version 5 » ; v4 « Avant restauration » ; l'éditeur ouvert affiche le contenu de la v2 et « Version 5 » | P1 | tests/ged/documents/versions.spec.ts |
| GED-28 | Utilisateur sans droit sur un document restreint | Document restreint ; utilisateur avec compte-acteur sans droit | API en son nom : fiche, versions, binaires, onglets annexes ; droit, confidentialité, cachet, vérification d'intégrité, cycle de vie, indexation, dépôt de version ; recherche ; écran | 404 partout, aucun effet ; non listé par la recherche ; écran « Document introuvable » | P1 | tests/ged/documents/acces.spec.ts |
| GED-28 | Document sans droit explicite ouvert à tous | Document sans aucun droit ; utilisateur sans rôle ni profil | API en son nom : fiche, droits | Fiche ouverte au niveau Consultation (2) ; liste des droits vide | P2 | `tests/ged/documents/acces.spec.ts` |
| GED-29 | Niveau Consultation : fiche en lecture seule | Document v1+v2 ; droit Consultation accordé à l'utilisateur | API en son nom : lectures, puis restaurer, sceller, vérifier, cycle de vie, indexer, déposer ; écran : fiche, onglets Versions, Sécurité, Accès | Lectures 200 ; écritures 403 avec message de niveau ; « Vos droits : Consultation », pas d'onglet Indexation, ni « Nouvelle version » ni « Restaurer » ; raisons « Niveau Modification requis… » / « Niveau Archivistique requis… » à la place des boutons ; pas de bouton « Accorder » | P1 | `tests/ged/documents/acces.spec.ts` |
| GED-29 | La gestion des accès suit l'accès à la fiche | Compte ayant accès à la fiche ; un tiers avec compte-acteur | API : octroi puis retrait d'un droit pour le tiers | La gestion des accès suit l'accès à la fiche | P1 | `tests/ged/documents/acces.spec.ts` |

## Éditeur collaboratif et rédaction assistée


Préconditions communes : administrateur connecté (fixture `page`) ; données créées par test avec `uniq()`
(espace privé de l'administrateur `POST /spaces`, document texte `POST /collab/documents`) ; comptes
non administrateurs créés par `createEditorUser` (`_helpers/editeur.ts` : `createRestrictedUser` + profil
par défaut, sans lequel l'éditeur répond 403). Pile sans fournisseur IA (mode « désactivée »).
WebSocket `/api/collab` relayé par le rewrite Next `/api/:path*` (URL déduite de la page).

### /editeur/nouveau

| Id | Scénario | Préconditions | Étapes | Résultat attendu | Priorité | Spec |
| --- | --- | --- | --- | --- | --- | --- |
| GED-30 | Créer un document vide puis l'ouvrir dans l'éditeur | Espace privé de l'administrateur | Ouvrir `/editeur/nouveau`, choisir l'espace, saisir un titre, laisser « Document vide », « Créer le document » | Redirection `/editeur/:id`, titre en en-tête, éditeur modifiable et « Connecté », « Version 1 » ; session `write`, une seule version (Création) | P1 | tests/ged/editeur/creation.spec.ts |
| GED-64 | Liste des espaces illisible à la création | Réponse 500 simulée | Ouvrir `/editeur/nouveau` ; « Réessayer » | « Le chargement des espaces a échoué », puis champ « Espace » | P2 | tests/ged/editeur/creation.spec.ts |
| GED-31 | Erreurs de saisie à la création (écran et API) | Espace privé de l'administrateur ; un autre compte | Écran : valider sans espace, puis titre blanc, puis « Importer un DOCX » sans fichier. API : libellé blanc, 501 caractères, champ inconnu, espace inexistant, espace invisible pour l'autre compte | Écran : « Choisissez un espace. », « Saisissez un titre. », « Choisissez le fichier DOCX à importer, ou décochez l'option. », aucune requête de création, URL inchangée. API : 400, 400, 400, 404, 404 | P2 | tests/ged/editeur/creation.spec.ts |

### /editeur/[documentId] — saisie, versions, DOCX, mentions

| Id | Scénario | Préconditions | Étapes | Résultat attendu | Priorité | Spec |
| --- | --- | --- | --- | --- | --- | --- |
| GED-32 | Saisie, enregistrement automatique et persistance | Document texte vide | Saisir deux paragraphes, attendre « Connecté · Enregistré », recharger la page ; variante : ouvrir un second onglet | Après rechargement, les deux paragraphes sont présents (deux blocs) ; l'export DOCX serveur les contient ; le second onglet relit le contenu | P1 | tests/ged/editeur/edition.spec.ts |
| GED-33 | Enregistrer une version, doublon, restauration | Document texte vide | Saisir, « Enregistrer une version » ; réenregistrer ; ajouter, enregistrer ; ajouter sans version ; « Plus d’actions » > « Historique » > « Restaurer la version 2 » | « Version 2 enregistrée. » et barre d'état « Version 2 » ; doublon : message « contenu identique », pas de version ; restauration : v4 « Avant restauration », v5 Restauration (depuis v2) courante, l'éditeur se recharge sur le contenu de la v2, barre d'état « Version 5 » (ANO-GED-16), contenu stable après rechargement. La boîte « Enregistrer une version » est neuve à chaque ouverture (ANO-GED-15) | P1 | tests/ged/editeur/versions.spec.ts |
| GED-34 | Exporter en DOCX | Document avec texte saisi | « Plus d’actions » > « Exporter en DOCX » | Téléchargement `<titre>.docx` contenant le texte | P2 | tests/ged/editeur/docx.spec.ts |
| GED-35 | Importer un DOCX (document existant, création, refus) | Document avec texte ; DOCX fabriqué en mémoire | (a) « Plus d’actions » > « Importer un DOCX… » ; (b) `/editeur/nouveau`, « Importer un DOCX » ; (c) `.txt` puis faux `.docx` | (a) « Le fichier DOCX a été importé. », contenu remplacé en direct, versions « Avant import DOCX » et « Import DOCX », barre d'état à jour ; (b) document créé, titre = nom du fichier, contenu importé ; (c) « Choisissez un fichier au format DOCX. », puis 400 « Le fichier n'est pas un document Word (.docx) valide », contenu et versions inchangés | P2 | tests/ged/editeur/docx.spec.ts |
| GED-36 | Mentions « @ » : candidats et notification | Document texte ; un second compte avec profil | API : candidats sur le nom du compte, requête d'un caractère, soi-même, document restreint, requête de 101 caractères. Écran : saisir « @<identifiant> », choisir la personne | API : candidat présent, `[]`, soi exclu, candidat retiré et 404 pour lui une fois le document restreint, 400. Écran : liste « Personnes à mentionner » + aide « ne lui donne pas accès », mention insérée, notification « … vous a mentionné dans le document « titre » » reçue | P2 | tests/ged/editeur/mentions.spec.ts |

### /editeur/[documentId] — droits et collaboration

| Id | Scénario | Préconditions | Étapes | Résultat attendu | Priorité | Spec |
| --- | --- | --- | --- | --- | --- | --- |
| GED-37 | Droits : lecture seule, refus, inexistant, sans profil, retrait en cours de session | Document texte ; comptes non administrateurs | (a) lecteur (droit Consultation) : API d'écriture puis écran ; (b) document restreint à l'administrateur, autre compte : 6 routes REST puis écran ; (c) `/editeur/2147483000`, `/editeur/abc`, `/editeur/0` ; (d) compte sans profil : session ; (e) lecteur connecté, puis document restreint | (a) session `read`, versions/restore/import 403, export 200 ; éditeur non modifiable, « Lecture seule », ni « Enregistrer une version » ni restauration, import désactivé ; (b) 404 « Document introuvable » partout, écran « Document inaccessible » ; (c) « Document inaccessible » ; (d) 403 « Aucun profil actif… » ; (e) connexion fermée (4401) au balayage, écran « Document inaccessible » | P1 | tests/ged/editeur/droits.spec.ts |
| GED-68 | Éditeur en arabe | Langue `ar` | Ouvrir `/editeur/:id` | `dir=rtl`, libellés arabes, « Version 1 » | P3 | tests/ged/editeur/panneaux.spec.ts |
| GED-63 | Session de l'éditeur illisible | Réponse 500 simulée | Ouvrir `/editeur/:id` ; « Réessayer » | « Éditeur indisponible », puis éditeur affiché | P2 | tests/ged/editeur/droits.spec.ts |
| GED-62 | Liaison temps réel coupée puis rétablie | Document texte ouvert | Couper la liaison, saisir, rétablir | « Modifications en attente de connexion » puis « Connecté · Enregistré à HH:MM » ; texte présent dans l'export | P1 | tests/ged/editeur/panneaux.spec.ts |
| GED-61 | Menu « Plus d’actions » et commentaire sur un passage | Document texte avec un passage saisi | Ouvrir le menu ; « Commenter la sélection » ; publier ; « Résoudre » ; « Fermer le panneau » | Entrées Commentaires, Historique, Rédiger avec l’IA, Importer, Exporter ; bouton « Plus d’actions, 1 commentaire ouvert » puis « Plus d’actions » | P2 | tests/ged/editeur/panneaux.spec.ts |
| GED-38 | Collaboration temps réel à deux | Document texte ; second compte avec droit Modification ; deux contextes navigateur | A (administrateur) et B ouvrent le document ; A saisit ; B saisit ; B quitte, A recharge | Chacun voit l'autre dans « Personnes connectées » ; le texte de A apparaît chez B et inversement ; curseur de B étiqueté chez A ; contenu commun persisté | P1 | tests/ged/editeur/collaboration.spec.ts |

### Rédaction assistée (sans IA)

| Id | Scénario | Préconditions | Étapes | Résultat attendu | Priorité | Spec |
| --- | --- | --- | --- | --- | --- | --- |
| GED-39 | Rédaction assistée sans fournisseur IA | Aucun réglage IA | API : catalogue, détail d'un modèle, génération (valide et refusée), limite de débit, création depuis un modèle. Écran : panneau « Rédiger avec l’IA » (« Plus d’actions »), « Insérer le modèle vide » ; `/editeur/nouveau` avec un « Modèle de document » | IA signalée désactivée, squelettes disponibles ; génération `{ disabled: true }`, refus 400 / 404 / 429 ; squelette inséré sans appel de génération ; document créé depuis le modèle | P2 | tests/ged/editeur/redaction.spec.ts |

## Recherche IA, gouvernance, connecteurs et réglages IA

### Recherche IA

| Id | Scénario | Préconditions | Étapes | Résultat attendu | Priorité | Spec |
|---|---|---|---|---|---|---|
| GED-40 | Question posée IA désactivée : repli plein texte | IA désactivée (mode 0), utilisateur avec le menu `/recherche-ia` | Ouvrir /recherche-ia, onglet « Poser une question », saisir une question, envoyer | Réponse `mode: fulltext`, message de repli affiché, aucune réponse générée ni citation, `decisionId` nul | P1 | tests/ged/recherche-ia/recherche-ia.spec.ts |
| GED-41 | « Rechercher » IA désactivée : repli plein texte (écran et API) | IA désactivée, menu `/recherche-ia` | Saisir un terme, cliquer « Rechercher » ; appeler `POST /ged/semantic-search` | 200, `mode: fulltext`, message de repli, liste (éventuellement vide) sans erreur | P1 | tests/ged/recherche-ia/recherche-ia.spec.ts |
| GED-41 | Document archivé retrouvé par le repli plein texte | Document créé puis validé (archivé) par les aides `_helpers/archives.ts`, libellé portant un terme unique | Rechercher le terme (API puis écran) | API : un seul résultat, ce document, son libellé, `score: null` ; écran : lien au libellé vers `/documents/<id>` | P1 | tests/ged/recherche-ia/recherche-ia.spec.ts |
| GED-42 | Saisie : minima, raccourcis, exemple | Menu `/recherche-ia` | Bouton désactivé sous le minimum ; Maj+Entrée = saut de ligne ; Entrée = envoi ; clic sur un exemple | Bouton inactif tant que la saisie est trop courte ; envoi seulement sur Entrée ; l'exemple remplit la saisie | P2 | tests/ged/recherche-ia/recherche-ia.spec.ts |
| GED-42 | Corps invalides refusés par l'API | Menu `/recherche-ia` | `POST /ged/semantic-search` et `/ask` avec requête vide, trop longue, champ inconnu, `limit` hors bornes | 400 avec message de validation, jamais 500 | P2 | tests/ged/recherche-ia/recherche-ia.spec.ts |
| GED-43 | Sans le menu : refus API | Utilisateur sans `/recherche-ia` | Appeler les routes | 403 « Vous n'avez pas accès à cette section. » | P1 | tests/ged/recherche-ia/recherche-ia.spec.ts |
| GED-43 | Refus affiché dès l'ouverture (décision Q5) | Utilisateur sans le menu | Ouvrir /recherche-ia par l'URL | « Accès refusé » d'entrée, pas de champ de question ; API 403 (ligne précédente) | P1 | tests/ged/recherche-ia/recherche-ia.spec.ts |
| GED-43 | Avec le menu : recherche permise, réindexation réservée | Utilisateur avec `/recherche-ia`, non administrateur ; un document | Rechercher ; réindexer | Non administrateur 403 ; administrateur : « IA désactivée » ; document inexistant 404 | P1 | tests/ged/recherche-ia/recherche-ia.spec.ts |
| GED-74 | Fournisseur en panne | IA active, service en erreur | Rechercher puis « Réessayer » | 503 et message d'indisponibilité ; reprise réussie | P2 | tests/ged/recherche-ia/recherche-ia-active.spec.ts |
| GED-73 | Réponse avec source citée | Idem, réponse simulée | Poser la question | « Réponse », « Sources citées », lien « Source 1 : ouvrir … » | P1 | tests/ged/recherche-ia/recherche-ia-active.spec.ts |
| GED-72 | Recherche sémantique avec résultats | Document texte archivé, indexé par le worker | Rechercher | « Passages pertinents », lien et pertinence | P1 | tests/ged/recherche-ia/recherche-ia-active.spec.ts |
| GED-71 | IA active sans document indexé | Organisation neuve, IA simulée | Rechercher ; poser une question | 200 sémantique vide, « je ne sais pas », aucun appel de rédaction | P1 | tests/ged/recherche-ia/recherche-ia-active.spec.ts |
| GED-44 | Limite de 6 questions par minute | Utilisateur neuf avec le menu | Poser 7 questions en moins d'une minute | 7e : 429, en-tête `Retry-After`, message « Trop de requêtes … » affiché à l'écran | P2 | tests/ged/recherche-ia/recherche-ia.spec.ts |

### Gouvernance

| Id | Scénario | Préconditions | Étapes | Résultat attendu | Priorité | Spec |
|---|---|---|---|---|---|---|
| GED-45 | Tableau de bord IA désactivée | IA désactivée, administrateur | Ouvrir /gouvernance | Mention courte et infobulle « Précisions » avec le message complet ; limite sur les noms de personnes | P1 | tests/ged/gouvernance/gouvernance.spec.ts |
| GED-46 | Filtres combinés sans résultat puis réinitialisation | Aucune proposition en base | Combiner type + statut ; réinitialiser | « Aucune proposition ne correspond à ces filtres. » puis retour à l'état initial | P2 | tests/ged/gouvernance/gouvernance.spec.ts |
| GED-46 | Filtres et identifiants invalides côté API | Administrateur | `GET /governance/proposals` avec type/statut/page invalides ; proposition inexistante | 400 ; 404 | P2 | tests/ged/gouvernance/gouvernance.spec.ts |
| GED-47 | Modale d'analyse | Administrateur | Lancer sans choix ; choisir un numéro introuvable puis deux | « Choisissez au moins un document. » ; message 404 centré sur le document ; « 0 document mis en file, 2 documents ignorés. » | P2 | tests/ged/gouvernance/gouvernance.spec.ts |
| GED-47 | Contrat de l'API d'analyse | Administrateur | `POST /governance/analyze` avec `documentIds` inexistants, `documentId` absent, corps invalides | 202 `queued: 0` + `ignored` ; 404 ; 400 | P1 | tests/ged/gouvernance/gouvernance.spec.ts |
| GED-48 | Sans le menu « Gouvernance » | Utilisateur sans `/gouvernance` | Ouvrir l'écran ; appeler l'API | État « Accès refusé… » ; 403 | P1 | tests/ged/gouvernance/gouvernance.spec.ts |
| GED-48 | Avec le menu, non administrateur | Utilisateur avec `/gouvernance` | Ouvrir l'écran ; analyser `{all: true}` | Écran ouvert ; « tout le fonds » refusé (403) | P1 | tests/ged/gouvernance/gouvernance.spec.ts |
| GED-49 | Revue d'une proposition inexistante ou mal adressée | Administrateur | Valider/rejeter un numéro inexistant ou invalide ; route générique `/ged/ai/decisions` | 404 / 400 ; « Décision IA introuvable » | P2 | tests/ged/gouvernance/gouvernance.spec.ts |
| GED-49 | Valider puis rejeter une vraie proposition | Trois documents archivés au même PDF (aides `_helpers/archives.ts`) ; worker `ged-governance` (`E2E_WORKER=1`, exigé) | Analyser (202, 3 en file) ; attendre les propositions « doublon exact » des deux copies ; valider l'une, rejeter l'autre ; revalider/rejeter | Original = le plus ancien, sans proposition ; validée : statut 1, doublon figé ; seconde revue 409 ; rejetée : statut 2, non figé ; tableau de bord : validées +1, rejetées +1 | P1 | tests/ged/gouvernance/gouvernance.spec.ts |

### Connecteurs

| Id | Scénario | Préconditions | Étapes | Résultat attendu | Priorité | Spec |
|---|---|---|---|---|---|---|
| GED-50 | Types de sources | Administrateur | `GET /connectors/types` ; ouvrir la modale de création | 7 types ; les types OAuth ne demandent aucun identifiant en saisie | P2 | tests/ged/connecteurs/connecteurs.spec.ts |
| GED-51 | Création d'un dossier surveillé par l'écran | `GED_CONNECTOR_FS_ROOTS` = racine temporaire des tests | Remplir la modale (libellé, chemin sous la racine), enregistrer | Connecteur créé, visible dans la liste et sa fiche ; aucun secret dans la vue | P1 | tests/ged/connecteurs/connecteurs.spec.ts |
| GED-52 | Test de connexion : réussite puis échec | Connecteur dossier sur un dossier temporaire | Tester ; supprimer le dossier ; tester à nouveau | Message de réussite puis échec explicite (jamais d'erreur HTTP) | P1 | tests/ged/connecteurs/connecteurs.spec.ts |
| GED-52 | Test d'un connecteur OAuth non autorisé | Connecteur Google Drive sans autorisation | `POST /connectors/:id/test` | `ok: false` avec message, sans appel externe | P2 | tests/ged/connecteurs/connecteurs.spec.ts |
| GED-53 | Erreurs du formulaire | Administrateur ; liste des groupes indisponible (repli en saisie libre) | Enregistrer vide ; groupes invalides ; chemin hors racine | Champs requis et groupes signalés sans envoi ; refus de l'API affiché | P2 | tests/ged/connecteurs/connecteurs.spec.ts |
| GED-53 | Configurations invalides côté API | Administrateur | Corps invalides, chemin hors racine, groupe hors bornes (repli et correspondance) | 400 à chaque cas | P2 | tests/ged/connecteurs/connecteurs.spec.ts |
| GED-54 | Désactivation, synchronisation bloquée, réactivation | Connecteur dossier actif | Menu « Plus » → Désactiver (confirmation), Activer | Inactif : pas de synchronisation en liste, bouton grisé en fiche ; API 409 | P1 | tests/ged/connecteurs/connecteurs.spec.ts |
| GED-54 | « Synchroniser maintenant » | Connecteur actif, Redis joignable | Cliquer « Synchroniser maintenant » | Demande mise en file, message de confirmation | P2 | tests/ged/connecteurs/connecteurs.spec.ts |
| GED-54 | Synchronisation traitée par le worker (`E2E_WORKER=1` exigé, plus de skip) | Worker `ged-connector-sync` actif | Synchroniser un dossier contenant un fichier | Passe réussie, élément repris | P2 | tests/ged/connecteurs/connecteurs.spec.ts |
| GED-75 | Ordre des connecteurs | Deux connecteurs | Ouvrir la liste | Le plus récent en premier | P2 | tests/ged/connecteurs/connecteurs.spec.ts |
| GED-55 | Autorisation OAuth sans identifiants d'application | Aucun identifiant d'application | Menu « Plus » → « Autoriser avec Google » | Refus expliqué ; « Non autorisé » reste | P2 | tests/ged/connecteurs/connecteurs.spec.ts |
| GED-56 | Page de retour OAuth | Administrateur | Ouvrir /connecteurs/oauth/callback sans paramètres, avec `error=access_denied`, avec un état forgé | Messages d'erreur dédiés, aucune autorisation enregistrée | P1 | tests/ged/connecteurs/connecteurs.spec.ts |
| GED-56 | API de retour OAuth | Administrateur | `POST /connectors/oauth/callback` avec état forgé ou corps invalide | 400 « Autorisation invalide ou expirée : recommencez » / validation | P1 | tests/ged/connecteurs/connecteurs.spec.ts |
| GED-57 | Non administrateur | Utilisateur au rôle très ouvert, non admin | Ouvrir liste, fiche, retour OAuth ; appeler toutes les routes | État « accès refusé » ; 403 partout | P1 | tests/ged/connecteurs/connecteurs.spec.ts |
| GED-57 | Fiche inexistante ou identifiant invalide | Administrateur | Ouvrir les deux adresses | « Ce connecteur est introuvable. » et lien « Retour aux connecteurs » | P2 | tests/ged/connecteurs/connecteurs.spec.ts |

### Réglages IA

| Id | Scénario | Préconditions | Étapes | Résultat attendu | Priorité | Spec |
|---|---|---|---|---|---|---|
| GED-58 | Lecture des réglages | IA désactivée, administrateur | `GET /ged/ai/settings` | Les 11 champs de la vue, sans point d'accès ni référence de clé | P1 | tests/ged/connecteurs/reglages-ia.spec.ts |
| GED-58 | Saisies invalides refusées sans écriture | Administrateur | `PUT` cloud sans masquage, référence hors liste blanche, clé à la place de la référence, dimension 512, délais/seuil hors bornes, local sans endpoint, endpoint ftp ou avec identifiants, mode 3, champ inconnu | 400 chacun, message explicite, secret jamais renvoyé, vue inchangée (`updatedAt` compris) | P1 | tests/ged/connecteurs/reglages-ia.spec.ts |
| GED-58 | Mise à jour partielle puis restauration | Administrateur, ni `GED_AI_API_KEY` ni `OPENAI_API_KEY` | `PUT {apiKeyRef, timeoutSeconds}` puis restauration | Champs modifiés seuls, `apiKeyConfigured: false`, IA toujours désactivée ; état initial restauré | P1 | tests/ged/connecteurs/reglages-ia.spec.ts |
| GED-58 | Saisies refusées à l'administrateur et à l'exploitant | Organisation neuve | `PUT` organisation puis exploitant | Champs de l'exploitant 403 ; saisies invalides 400 ; rien d'écrit, aucun secret renvoyé | P1 | tests/ged/connecteurs/reglages-ia.spec.ts |
| GED-58 | Mises à jour partielles : chacun sa part | Organisation neuve | Exploitant puis administrateur | Chacun ne change que ses champs | P2 | tests/ged/connecteurs/reglages-ia.spec.ts |
| GED-78 | Écran des réglages IA : non administrateur | Utilisateur non administrateur | Ouvrir `/admin/organisation/ia` | « Accès refusé » dès l'ouverture | P1 | tests/ged/connecteurs/reglages-ia.spec.ts |
| GED-77 | Écran des réglages IA : refus expliqués | Organisation neuve | Locale ; Cloud sans puis avec masquage | Messages d'indisponibilité ; masquage obligatoire sans envoi | P2 | tests/ged/connecteurs/reglages-ia.spec.ts |
| GED-76 | Écran des réglages IA : enregistrer le mode local | Point d'accès fixé par l'exploitant (simulé) | Choisir « Locale », enregistrer, recharger | « Réglages IA enregistrés » ; réglage conservé | P1 | tests/ged/connecteurs/reglages-ia.spec.ts |
| GED-59 | Socle IA désactivé | IA désactivée | `GET /ged/ai/status` ; analyser un document ; lister/consulter/réviser des décisions ; règles de masquage | `{enabled:false, mode:0}` ; `{disabled:true}` sans mise en file ; 400 sur filtres et identifiants invalides ; 404 « Décision IA introuvable » | P2 | tests/ged/connecteurs/reglages-ia.spec.ts |
| GED-59 | Non administrateur | Utilisateur avec les menus GED, non admin | Appeler toutes les routes `/ged/ai/*` | 403 « Réservé aux administrateurs », réglages inchangés | P2 | tests/ged/connecteurs/reglages-ia.spec.ts |


## Phase B du 2026-12-26 : scénarios ajoutés ou complétés

| Id | Titre | Préconditions | Étapes | Résultat attendu | Priorité | Fichier |
| --- | --- | --- | --- | --- | --- | --- |
| GED-80 | Frappe simultanée dans deux navigateurs | Document d'éditeur ouvert par deux personnes habilitées | Les deux saisissent en même temps | Les deux écrans convergent, aucune saisie perdue, contenu retrouvé après rechargement | P1 | editeur/temps-reel.spec.ts |
| GED-81 | Coupure puis retour du réseau d'un seul poste | Deux postes connectés | Couper un poste, saisir des deux côtés, rétablir | Les deux saisies sont conservées et visibles des deux côtés | P1 | editeur/temps-reel.spec.ts |
| GED-82 | Droit abaissé à la consultation pendant la saisie | Personne avec droit de modification sur un document ouvert | Retirer le droit de modification pendant la saisie | Avertissement, éditeur en lecture seule, plus de bouton d'enregistrement | P1 | editeur/temps-reel.spec.ts |
| GED-83 | Rédaction assistée : proposition valide ; contrôle du panneau | IA simulée active | Générer puis insérer | Proposition affichée sans insertion, puis insérée une fois ; écran sans violation grave | P2 | editeur/redaction-ia.spec.ts, documents/controle-ecrans.spec.ts |
| GED-84 | Rédaction assistée : réponse inexploitable | IA simulée | Générer | Message clair, document intact, nouvel essai possible | P2 | editeur/redaction-ia.spec.ts |
| GED-85 | Rédaction assistée : réponse lente | IA simulée | Générer et attendre | État de chargement, aucun second envoi | P2 | editeur/redaction-ia.spec.ts |
| GED-86 | Rédaction assistée : panne puis IA coupée | IA simulée | Générer en panne, puis couper l'IA | Messages, aucun bouton figé, modèles vides proposés | P2 | editeur/redaction-ia.spec.ts |
| GED-87 | DOCX : accents, arabe, tableau, image, nom de fichier | Document d'éditeur ; DOCX fabriqué en mémoire | Importer, exporter, réimporter ; créer par import | Contenu fidèle, arabe de droite à gauche, images annoncées ignorées, titre repris sans altération | P2 | editeur/docx.spec.ts |
| GED-88 | Fiche : actions répétées | Document PDF | Vérifier, sceller, renouveler, déposer deux versions | Aucun bouton figé en chargement | P2 | documents/boutons.spec.ts |
| GED-89 | Éditeur : enregistrement en échec puis réussi, exports répétés | Document d'éditeur | Enregistrer (500), réessayer trois fois, exporter deux fois | Message d'erreur, aucun bouton figé, version créée | P2 | editeur/boutons.spec.ts |
| GED-20 | Contrôle de chaque onglet de la fiche et de l'aperçu | Document à deux versions, vérifié et scellé | Parcourir les onglets | Aucune clé brute, aucun débordement, aucune violation grave | P2 | documents/controle-ecrans.spec.ts |
| GED-21 | « Retour à la recherche » sur une page ouverte directement | Aucun historique | Ouvrir une adresse invalide | Le bouton ramène à la recherche | P2 | documents/fiche.spec.ts |
| GED-22 | Dépôt d'une version : nom accentué et journal lisible | Document PDF | Déposer un fichier au nom accentué et arabe | Nom conservé ; journal « Version 2 créée » sans code technique | P2 | documents/versions.spec.ts |
| GED-31 | Erreur de titre effacée quand le titre devient facultatif | Écran de création avec erreur de titre | Cocher « Importer un DOCX » | L'erreur de titre disparaît | P3 | editeur/creation.spec.ts |
| GED-61 | Contrôle de la création et de chaque panneau de l'éditeur | Espace et document | Parcourir les panneaux | Aucune clé brute, aucune violation grave | P2 | documents/controle-ecrans.spec.ts |
| GED-68 | Contrôle en arabe | Langue arabe | Fiche, éditeur, création | Lecture de droite à gauche, aucune violation grave | P2 | documents/controle-ecrans.spec.ts |
| GED-90 | Recherche IA : réponse illisible du modèle | Organisation neuve, IA simulée, document indexé | Poser la question ; « Réessayer » après rétablissement | 503 expliqué sans texte brut du modèle ; puis réponse sourcée | P1 | tests/ged/recherche-ia/recherche-ia-robustesse.spec.ts |
| GED-91 | Recherche IA : réponse lente | Organisation neuve, IA simulée, requête retenue | Poser la question, Entrée deux fois, « Annuler », relancer | Chargement annoncé, un seul envoi, saisie conservée, boutons libérés | P1 | tests/ged/recherche-ia/recherche-ia-robustesse.spec.ts |
| GED-92 | Recherche IA : IA coupée après indexation | Document indexé puis IA désactivée | Poser une question | Repli plein texte annoncé, ni pertinence ni source, aucun appel au modèle | P1 | tests/ged/recherche-ia/recherche-ia-robustesse.spec.ts |
| GED-93 | Synchronisation suivie à l'écran | Worker actif, dossier avec un fichier | Fiche → « Synchroniser maintenant » | Message de fin, passe « Réussie » et fichier listé sans recharger | P1 | tests/ged/connecteurs/connecteurs-ecran.spec.ts |
| GED-94 | Actions répétées sur un connecteur (ANO-GED-15) | Connecteur dossier | Tester, Désactiver, Activer plusieurs fois (fiche puis liste) | Aucun bouton ne reste en chargement ni ne change de nom accessible | P2 | tests/ged/connecteurs/connecteurs-ecran.spec.ts |
| GED-95 | Connecteurs sur écran étroit | Un connecteur, 390 px de large | Ouvrir la liste, toucher le libellé | Libellé non recouvert par la colonne des actions, fiche ouverte | P2 | tests/ged/connecteurs/connecteurs-ecran.spec.ts |

## Règles vérifiées et suivi

| Id | Règle | Vérification |
| --- | --- | --- |
| ANO-GED-07 | Un identifiant au-delà d’un INT4 est refusé proprement, jamais par un 500 | GED-21, `test.fixme` « lot transverse » |
| ANO-GED-09 | Une erreur de validation affiche sa règle, pas un code HTTP (`apps/web/app/lib/api.ts`) | GED-17 |
| ANO-GED-12 | Seuls les documents archivés se rattachent à un espace | `spaces.service.ts` (409), tests unitaires, GED-15 |
| ANO-GED-13 | L’éditeur charge une seule copie de prosemirror (build ESM navigateur de `packages/editor`) | Scénarios de l’éditeur |
| ANO-GED-14 | La liste des connecteurs montre le plus récent en tête | `connecteurs/_tests/liste.test.ts`, GED-75 |
| ANO-GED-15 | Un bouton réutilisé ne garde ni icône de chargement ni nom accessible « loading … » | GED-88, GED-89, GED-94 |
| ANO-GED-16 | Après une restauration, la barre d’état de l’éditeur affiche la version courante | GED-33 |
| GED-43 (Q5) | Un écran de menu ouvert par son adresse sans le droit affiche « Accès refusé » | GED-43 |

## Reprise du 2026-12-26

Ces règles sont portées sur l'application multi-tenant avec leurs tests unitaires. S'y ajoutent la recherche
sémantique avec IA active (GED-72) et la restauration d'un texte natif depuis la fiche, alignée sur l'éditeur (GED-60).
