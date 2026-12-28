# Scénarios E2E : socle et administration

Specs sous `apps/e2e/tests/socle/`. Chaque test Playwright porte l'identifiant `SOC-xx` dans son titre.
Priorités : P1 critique, P2 important, P3 confort. Les tests en `test.fixme` sont signalés dans la
colonne Spec, avec leur motif (question métier ou outillage manquant).

Aides partagées : `_helpers/accounts.ts` (rôle restreint, utilisateur, levée du mot de passe
provisoire), `_helpers/admin.ts` (seul import de `support/`), `_helpers/jwt.ts`, `_helpers/session.ts`,
`_helpers/tache-a.ts`, `_helpers/securite.ts`, `_helpers/referentiels.ts`, `_helpers/dashboards.ts`,
`_helpers/fichiers.ts`.

## Parcours de bout en bout

| Id | Scénario | Préconditions | Étapes | Résultat attendu | Priorité | Spec |
|---|---|---|---|---|---|---|
| SOC-19 | Rôle restreint de bout en bout, par l'interface | Session admin | Sur /admin/roles, créer un rôle avec Tableaux de bord, Recherche et Types de document. Sur /admin/users, créer un compte de ce rôle. Dans un nouveau contexte : connexion, changement de mot de passe imposé, lecture de la navigation (rail et panneau), ouverture de /admin/users par URL, appel GET /users. L'admin ajoute « Utilisateurs » au rôle, l'utilisateur recharge | POST /roles 201 et POST /users 201. Modules Docu-Archives (Tableaux de bord, Recherche) et Réglages (Types de document). La navigation ajoute Docu-Flow (Boîte de tâches), ouverte à tous les profils. Sur /admin/users ouvert par URL : écran « Accès refusé » dès l'ouverture, aucun appel à /users ; appel API direct : 403. Après PATCH du rôle (200) : « Utilisateurs » apparaît sous Réglages, la page charge (200), l'API répond 200. Second test : pour un rôle limité à Recherche, /admin/users affiche « Accès refusé » sans bouton « Ajouter un utilisateur » | P1 | parcours/role-restreint.spec.ts |

## Connexion et session

| Id | Scénario | Préconditions | Étapes | Résultat attendu | Priorité | Spec |
|---|---|---|---|---|---|---|
| SOC-01 | Champs vides | Sans session | Valider le formulaire vide, puis avec le nom seul | « Saisissez votre nom d’utilisateur. » puis « Saisissez votre mot de passe. » ; aucun POST /auth/login | P2 | auth/connexion.spec.ts |
| SOC-02 | Identifiants faux ; espaces de fin tolérés | Compte créé | Mot de passe faux ; utilisateur inconnu ; bons identifiants suivis d'espaces | 401 et « Identifiants invalides — … », pas de jeton. Avec espaces : ils sont retirés, arrivée sur /workflows/boite (compte sans rôle) | P1 | auth/connexion.spec.ts |
| SOC-03 | Compte désactivé dans l'organisation | Compte désactivé | Connexion par l'API et par l'écran ; mot de passe faux ; réactivation | 403 (NO_TENANT_ACCESS) et « Aucune organisation n’est accessible avec ce compte. » ; mot de passe faux : 401 ; après réactivation, 201 | P1 | auth/connexion.spec.ts |
| SOC-04 | Jeton absent ou altéré | Sans session | /admin/users et /profil sans jeton ; jeton mal signé dans localStorage ; appels API sans jeton ou avec jeton forgé | Retour à /login (l'adresse peut porter ?next=) ; /auth/me répond 401 et le jeton est effacé ; API 401 sur /auth/me, /auth/profile, /users, /roles | P1 | auth/connexion.spec.ts |
| SOC-05 | Jeton expiré | Secret JWT de la pile connu | Jeton réel re-signé : témoin non expiré, puis expiré, par l'API et par l'écran | Témoin 200 ; jeton expiré 401 ; retour à /login, jeton effacé | P2 | auth/connexion.spec.ts (fixme si le secret est absent) |
| SOC-06 | Jeton émis avant la désactivation | Compte connecté puis désactivé, puis réactivé | GET /auth/me avec l'ancien jeton | 403 MEMBERSHIP_DISABLED tant que désactivé ; 401 SESSION_REVOKED après réactivation | P2 | auth/connexion.spec.ts |
| SOC-07 | /login avec une session active | Session admin | Ouvrir /login | Redirection vers /dashboards | P2 | auth/connexion.spec.ts |
| SOC-08 | Retour arrière après déconnexion | Session admin | /dashboards, puis /search, puis Déconnexion, puis retour arrière | On reste sur /login, sans barre latérale ni jeton | P1 | auth/connexion.spec.ts |
| SOC-39 | Session absente ou invalide (API) | — | 4 routes × (sans en-tête, « abc », signature fausse, alg none) ; POST /users avec un jeton forgé ; login inconnu ; navigateur avec jeton invalide | 401 partout ; le navigateur revient sur /login | P1 | api-acces/permissions-socle.spec.ts |

## Accueil

| Id | Scénario | Préconditions | Étapes | Résultat attendu | Priorité | Spec |
|---|---|---|---|---|---|---|
| SOC-09 | Redirections d'accueil | Session admin, puis sans session | Ouvrir /, puis /admin ; ouvrir / sans session | /dashboards ; /admin/classification-plans (titre « Plan de classement ») ; /login | P2 | auth/accueil.spec.ts |

## Mot de passe imposé

| Id | Scénario | Préconditions | Étapes | Résultat attendu | Priorité | Spec |
|---|---|---|---|---|---|---|
| SOC-10 | Première connexion | Compte créé par l'API (mustChangePwd vrai) | Connexion, étape « Changez votre mot de passe », validation | Aucune session avant le changement ; arrivée sur /workflows/boite (compte sans rôle) ; /auth/me renvoie mustChangePwd faux ; l'ancien mot de passe donne 401, le nouveau passe sans l'étape | P1 | auth/mot-de-passe-force.spec.ts |
| SOC-11 | Étape imposée : refus et abandon | Idem | Mot de passe vide, 5 caractères, provisoire reconduit, espace final, confirmation différente ; « Utiliser un autre compte » ; URL directe | Messages exacts, aucun appel change-password ; aucun jeton ; l'obligation reste posée côté serveur | P2 | auth/mot-de-passe-force.spec.ts |
| SOC-12 | Réinitialisation par l'admin | Compte en service | POST /users/:id/reset-password, puis connexion | L'ancien mot de passe donne 401 ; mustChangePwd vrai ; étape imposée, puis accueil | P1 | auth/mot-de-passe-force.spec.ts |
| SOC-13 | Mot de passe fixé depuis la fiche admin | Compte en service | PATCH /users/:id {password}, puis connexion | mustChangePwd vrai à la connexion (hypothèse métier appliquée) | P1 | auth/mot-de-passe-force.spec.ts |

## Mon profil

| Id | Scénario | Préconditions | Étapes | Résultat attendu | Priorité | Spec |
|---|---|---|---|---|---|---|
| SOC-14 | Profil d'un compte restreint | Rôle (2 menus, description) et habilitation | Ouvrir /profil | Nom de famille, prénom, identifiant, e-mail, « Actif », « Non requis », rôle et description, « 3 menus », niveau d'habilitation ; pas de mention « Administrateur » | P2 | profil/profil.spec.ts |
| SOC-15 | Profil administrateur | Admin | Ouvrir /profil | « Administrateur », « Tous (administrateur) », texte d'accès total | P3 | profil/profil.spec.ts |
| SOC-16 | Changement nominal | Compte en service | Mot de passe actuel, nouveau, confirmation, puis Modifier | 200 et « Mot de passe modifié. » ; champs vidés, session conservée ; l'ancien mot de passe donne 401, le nouveau 201 | P1 | profil/profil.spec.ts |
| SOC-17 | Erreurs de changement | Idem | Champs vides ; 5 caractères ; espace final ; confirmation différente ; mot de passe actuel faux | Messages exacts, sans appel API ; pour l'actuel faux : 400 « Mot de passe actuel incorrect », ancien mot de passe toujours valable | P1 | profil/profil.spec.ts |
| SOC-18 | Obligation en cours avec une session ouverte | Jeton obtenu par l'API, mustChangePwd vrai | Ouvrir /profil, puis changer le mot de passe | Alerte « Vous devez changer… » et « Exigé… » ; après le changement : alerte masquée, « Non requis », /auth/me faux | P2 | profil/profil.spec.ts |

## Écran Utilisateurs

| Id | Scénario | Préconditions | Étapes | Résultat attendu | Priorité | Spec |
|---|---|---|---|---|---|---|
| SOC-20 | Liste des comptes | Rôle et utilisateur créés | Ouvrir /admin/users ; onglets et colonnes ; rechercher l'identifiant, puis « admin », puis un terme inconnu | Onglets « Comptes » et « Invitations » ; colonnes présentes ; la ligne affiche rôle, « Identifiant libre », « Actif », « Jamais » ; `admin` n'est pas listé ; « Aucun compte trouvé » | P1 | users/utilisateurs-ecran.spec.ts |
| SOC-21 | Création nominale ; mot de passe provisoire signalé | Rôle créé | « Ajouter un utilisateur », remplir, choisir le rôle, « Créer » ; puis connexion avec le mot de passe provisoire | 201 et « Utilisateur créé » ; la connexion répond mustChangePwd vrai | P1 | users/utilisateurs-ecran.spec.ts |
| SOC-22 | Erreurs de saisie ; adresse facultative | — | « Créer » avec tout vide ; e-mail invalide ; mot de passe de 5 caractères ou bordé d'espaces ; corps invalides envoyés à l'API (dont identifiant en forme d'adresse) ; création sans e-mail | Messages sous les champs, aucun POST ; l'API répond 400 ; sans e-mail : 201 et « Aucune — pas de notification » | P1 | users/utilisateurs-ecran.spec.ts |
| SOC-23 | Identifiant déjà utilisé | Compte existant | Créer avec le même identifiant ; puis par l'API avec des espaces autour | 409, « Cet identifiant n’est pas disponible. Choisissez-en un autre. », la modale reste ouverte ; 409 aussi pour la variante avec espaces | P1 | users/utilisateurs-ecran.spec.ts |
| SOC-24 | Modification du rôle et de la confidentialité | Rôles A et B, une confidentialité, compte sur A | « Modifier », choisir B et l'habilitation, « Enregistrer » | 200 et « Utilisateur modifié » ; la ligne affiche B ; /auth/me de l'utilisateur renvoie B sans reconnexion | P1 | users/utilisateurs-ecran.spec.ts |
| SOC-25 | Désactivation depuis la liste | Compte actif | « Autres actions » > « Désactiver », confirmer ; se connecter ; puis « Réactiver » | 200, « Compte désactivé », état « Désactivé », connexion 403 ; après réactivation, connexion 201 | P1 | users/utilisateurs-ecran.spec.ts |
| SOC-26 | Jeton déjà émis après un changement de compte | Session ouverte | Désactiver le compte, ou rétrograder un administrateur | Désactivé : 403 MEMBERSHIP_DISABLED. Rétrogradé : 401 SESSION_REVOKED ; après reconnexion, 403 sur /users et /roles/menus et menus réduits à `['/']` | P1 | users/utilisateurs-session.spec.ts |
| SOC-27 | Réinitialisation du mot de passe | Compte actif (identifiant libre) | POST /users/:id/reset-password ; ou saisie dans la fiche | Ancien mot de passe 401, nouveau accepté avec mustChangePwd vrai ; moins de 6 caractères : 400 ; sans mot de passe : 400 TEMPORARY_PASSWORD_REQUIRED ; id inconnu : 404 | P1 | users/utilisateurs-ecran.spec.ts, users/utilisateurs-session.spec.ts |
| SOC-28 | Suppression | Compte créé | « Autres actions » > « Supprimer », puis « Annuler » ; puis confirmer | Annuler garde le compte. Confirmer : 200, « Utilisateur supprimé », ligne absente, connexion 401, jeton déjà émis en 401 | P1 | users/utilisateurs-ecran.spec.ts, users/utilisateurs-session.spec.ts |
| SOC-29 | Actions sur son propre compte administrateur (API) | Administrateur dédié connecté | Sur soi : PATCH isDisabled, PATCH isAdmin faux, disable, DELETE | 403 SELF_ACTION_FORBIDDEN ; reste administrateur | P1 | users/utilisateurs-session.spec.ts |

## Écran Rôles

| Id | Scénario | Préconditions | Étapes | Résultat attendu | Priorité | Spec |
|---|---|---|---|---|---|---|
| SOC-30 | Création avec menus | — | « Créer le rôle » sans nom ou avec des espaces, puis un nom ; cocher Recherche et Utilisateurs | « Saisissez un nom pour le rôle. » et aucun POST ; puis 201, « Rôle créé », formulaire vidé ; un porteur du rôle voit exactement ces menus plus « / » | P1 | roles/roles-ecran.spec.ts |
| SOC-31 | Modification des menus | Rôle [/search], porteur connecté | « Permissions du rôle … », décocher Recherche, cocher Utilisateurs, « Enregistrer » ; variante : saisir puis « Annuler » | « Rôle mis à jour » ; /auth/me change et GET /users passe de 403 à 200 avec le même jeton ; « Annuler » demande confirmation et n'enregistre rien | P1 | roles/roles-ecran.spec.ts |
| SOC-32 | Désactivation du rôle | Rôle [/admin/users, /search], porteur connecté | PATCH isActive faux, puis vrai | Menus réduits à `['/']` et /users en 403 ; puis menus rendus et 200 | P1 | roles/roles-ecran.spec.ts (fixme pour l'interrupteur à l'écran : question) |
| SOC-33 | Rôle système non modifiable | Seed | Ligne système : tag « Système », action « Voir les permissions du rôle … » ; PATCH et DELETE par l'API | Carte en lecture seule ; l'API répond 400 avec message exact ; rôle inchangé | P1 | roles/roles-ecran.spec.ts |
| SOC-34 | Suppression d'un rôle utilisé | Rôle [/admin/users] avec un porteur | « Supprimer le rôle … », lire « 1 utilisateur perdra ce rôle… », confirmer ; rôle destinataire d'un courrier : suppression refusée | 200 et « Rôle supprimé » ; le porteur n'a plus de rôle, menus `['/']`, /users en 403 ; un second DELETE répond 404 | P1 | roles/roles-ecran.spec.ts (dont rôle destinataire d'un courrier : 400 lisible, rôle conservé) |
| SOC-35 | Validation du rôle | — | API : nom vide, fait d'espaces, de 201 caractères ; menuKeys avec clés inconnues, « / » ou doublons ; PATCH sur id inconnu ; nom déjà utilisé | 400 ; seules les clés assignables sont retenues ; 404 ; 409 « Un rôle actif porte déjà ce nom. » | P2 | roles/roles-ecran.spec.ts |

## Permissions API du socle

| Id | Scénario | Préconditions | Étapes | Résultat attendu | Priorité | Spec |
|---|---|---|---|---|---|---|
| SOC-36 | Utilisateur sans menu d'administration | Rôle [/search] | Table de routes : users (dont disable, enable, close-sessions), roles, document-permissions, file-types, confidentialites, statistiques (/analytics/layout) | 403 partout ; aucune donnée modifiée | P1 | api-acces/permissions-socle.spec.ts |
| SOC-37 | Administrateur délégué (menus Utilisateurs, Rôles) | Rôle [/admin/users] ; rôle [/admin/roles] | Créer un admin ; se promouvoir ; reset, patch, disable, close-sessions, groups, delete sur un autre admin ; attribuer le rôle système ; gérer un compte ordinaire ; s'attribuer un rôle non système plus large ; élargir son propre rôle | Qualité d'administrateur, compte administrateur et rôle système réservés à un administrateur (403, ADMIN_REQUIRED) ; comptes ordinaires gérés ; rôle plus large et élargissement : 200 (règle confirmée) | P1 | api-acces/permissions-socle.spec.ts |
| SOC-38 | Droits sur un document et par type | Rôle avec menus de sécurité par type ; rôle [/search] | POST /referentials/document-permissions ; sans menu de sécurité : POST, GET et DELETE /referentials/document-type-permissions | Droit par document réservé à un administrateur ; droits par type : exige un menu de sécurité (403) ; le droit accordé par l'admin reste en place | P1 | api-acces/permissions-socle.spec.ts |

## Sécurité : confidentialités

| Id | Scénario | Préconditions | Étapes | Résultat attendu | Priorité | Spec |
|---|---|---|---|---|---|---|
| SOC-40 | Créer un niveau | Admin | Saisir un libellé, puis Ajouter | 201 et « Élément créé » ; rang multiple de 10, au-dessus de tous les rangs actifs | P1 | securite/confidentialites.spec.ts |
| SOC-41 | Libellé vide ; rang non saisissable | Admin | Libellé vide ou fait d'espaces ; POST avec `rank` | Ajouter inactif ; 400 ; `rank` ignoré (calculé) | P2 | securite/confidentialites.spec.ts |
| SOC-42 | Doublon de libellé | Niveau existant | Même libellé à l'écran ; variantes de casse et d'espaces par l'API ; désactiver puis recréer | 409 « Un niveau de confidentialité actif porte déjà ce libellé » (jamais 500) ; libellé réutilisable après désactivation | P1 | securite/confidentialites.spec.ts |
| SOC-43 | Renommer en ligne | 2 niveaux | Édition en ligne ; renommer vers l'autre libellé ; PATCH avec rang, avec espaces, sur id inconnu | « Modifié », rang inchangé ; 409 et valeur rétablie ; 400 ; 404 | P1 | securite/confidentialites.spec.ts |
| SOC-44 | Désactiver un niveau porté par un compte | Niveau et utilisateur habilité | Désactiver ; DELETE sur id inconnu | « Élément désactivé », absent des listes ; le compte garde son habilitation ; 404 | P1 | securite/confidentialites.spec.ts |
| SOC-45 | Refus sans le menu | Rôle limité à /admin/dossiers | API GET/POST/PATCH/DELETE ; rail « Réglages » ; écran par URL directe | GET 200, écritures 403 ; pas de groupe « Sécurité Documentaire » ; écran « Accès refusé » | P1 | securite/confidentialites.spec.ts |
| SOC-46 | Titulaire du seul menu Confidentialités | Rôle [confidentialites] | POST/PATCH/DELETE ; PATCH /users/confidentialite | 201/200/200 ; 403 sur le menu voisin | P2 | securite/confidentialites.spec.ts |

## Sécurité : confidentialité des utilisateurs

| Id | Scénario | Préconditions | Étapes | Résultat attendu | Priorité | Spec |
|---|---|---|---|---|---|---|
| SOC-47 | Affectation en masse | 2 comptes, 1 niveau | Rechercher, cocher 2 comptes, choisir le niveau, Appliquer, confirmer | « Niveau appliqué à 2 utilisateurs. » ; colonne et GET /users à jour | P1 | securite/confidentialite-utilisateurs.spec.ts |
| SOC-48 | Retrait de l'habilitation | 2 comptes habilités | Cocher sans niveau, puis Retirer | Alerte « Aucun niveau sélectionné » ; habilitation remise à null | P1 | securite/confidentialite-utilisateurs.spec.ts |
| SOC-49 | Niveau d'un administrateur réservé aux administrateurs ; compte « admin » non proposé | Titulaire du seul menu, 1 administrateur, 1 compte ordinaire | Rechercher « admin » ; PATCH en masse par le titulaire ; à l'écran, « Sélectionner tout » | « admin » absent ; 403 `ADMIN_REQUIRED`, rien d'écrit ; case de l'administrateur inactive, sélection (1) | P1 | securite/confidentialite-utilisateurs.spec.ts |
| SOC-50 | Portée de cet écran | Rôle [confidentialite-utilisateurs] | GET /users ; PATCH en masse avec champs hors contrat ; PATCH /users/:id ; POST /users | 200 ; champs hors contrat ignorés ; 403 ; 403 | P1 | securite/confidentialite-utilisateurs.spec.ts |
| SOC-51 | Saisies invalides | Compte | `userIds:[]`, niveau absent, mauvais types ; niveau inexistant | 400 ; 404 « Niveau de confidentialité introuvable », rien d'écrit | P2 | securite/confidentialite-utilisateurs.spec.ts |
| SOC-52 | Refus sans le menu | Rôle [/admin/dossiers] | API GET /users et PATCH ; rail « Réglages » ; écran par URL | 403/403 ; groupe absent ; écran « Accès refusé » | P1 | securite/confidentialite-utilisateurs.spec.ts |

## Sécurité : type de document par rôle et par utilisateur

| Id | Scénario | Préconditions | Étapes | Résultat attendu | Priorité | Spec |
|---|---|---|---|---|---|---|
| SOC-53 | Octroyer à un rôle sur 2 types | Rôle, 2 types | Rôles, Types, niveau « Consultation », Accorder, déplier | « Droit accordé (1 × 2). » ; 2 lignes `scope:role` | P1 | securite/type-par-profil.spec.ts |
| SOC-54 | Retrait unitaire, puis « Tout retirer » | Rôle avec 3 droits, rôle témoin | Retirer un droit ; Tout retirer | « Droit retiré. », puis « 2 droits retirés. » ; droits du témoin intacts | P1 | securite/type-par-profil.spec.ts |
| SOC-55 | Saisies invalides | Rôle, acteur, type, type désactivé | Accorder sans sélection ; 11 corps invalides ; DELETE sur id inconnu | Avertissement à l'écran ; 400 (corps, niveau « Denied », dates) ; 404 (références absentes ou désactivées) ; rien d'écrit | P1 | securite/type-par-profil.spec.ts |
| SOC-56 | « Denied » jamais proposé | — | GET permission-levels ; ouvrir le Select « Niveau » | 4 options, sans « Denied » | P2 | securite/type-par-profil.spec.ts |
| SOC-57 | Cloisonnement des deux écrans | Droit par rôle et droit par acteur sur un même type | Ouvrir les 2 écrans | Chacun ne montre que son propre périmètre | P2 | securite/type-par-profil.spec.ts |
| SOC-100 | Barre d'octroi immobile | 2 rôles et 3 types aux libellés longs sélectionnés | À 1280, 800 puis 390 px, relever les boîtes image par image pendant 1 s | Une seule géométrie par largeur | P2 | securite/type-par-profil.spec.ts |
| SOC-58 | Octroi daté à un utilisateur, puis retrait | Acteur avec profil par défaut, type | Utilisateurs, Types, « Modification », du 01/01/2026 au 31/12/2026, Accorder, déplier, retirer | Corps envoyé exact ; « 01/01/2026 → 31/12/2026 » ; retrait OK | P1 | securite/type-par-utilisateur.spec.ts |
| SOC-59 | Droits par type réservés aux menus de sécurité par type | Rôle [/admin/dossiers] ; rôle [type-par-utilisateur] ; droit accordé par l'admin | Sans menu : POST, GET, DELETE ; titulaire du menu : GET, POST sur son rôle, DELETE du droit d'autrui et du sien | Sans menu : 403 ×3, rien d'écrit ; titulaire : 200, 201, 200, 200 (décision du 2026-11-22) | P1 | securite/type-par-utilisateur.spec.ts |
| SOC-60 | Effet d'un droit par type sur la visibilité | Espace neuf, document indexé par acquisition, un porteur | Poser, remplacer, faire échoir les droits du type | Sans droit : visible ; droit pour un autre rôle : absent de la recherche, fiche 404 ; Consultation : visible, indexation 403 ; Administration : indexation 200 ; droit échu seul : masqué | P3 | securite/effets-acces.spec.ts |
| SOC-61 | Effet du rang de confidentialité sur la visibilité | Espace neuf, document au niveau le plus élevé, créateur et lecteur | Changer l'habilitation du lecteur, puis désactiver le niveau | Sans habilitation ou niveau inférieur : masqué (recherche et fiche 404) ; même niveau : visible ; créateur sous-habilité : visible ; niveau désactivé : toujours appliqué (comportement actuel, question ouverte) | P3 | securite/effets-acces.spec.ts |

## Référentiels

| Id | Scénario | Préconditions | Étapes | Résultat attendu | Priorité | Spec |
|---|---|---|---|---|---|---|
| SOC-62 | Types de document : créer, renommer, désactiver | Admin | Ajouter ; modifier en ligne ; Désactiver et confirmer | « Type de document créé », « Modifié », « Type de document désactivé » ; libellé réutilisable | P1 | referentiels/types-document.spec.ts |
| SOC-63 | Types de document : requis, doublon, inconnus | 2 types | Libellé vide ; doublon à la création et au renommage ; PATCH/DELETE sur id inconnu | Bouton inactif ; 409 « Un type de document actif porte déjà ce libellé » ; 400 ; 404 | P1 | referentiels/types-document.spec.ts |
| SOC-64 | Exports Excel et PDF (4 écrans) | Une ligne créée | Boutons Excel et PDF ; GET export | Fichiers `.xlsx` (PK) et `.pdf` (%PDF-), MIME et nom corrects | P1 | referentiels/exports.spec.ts |
| SOC-65 | Dossiers : racine, sous-dossier, code, désactivation | Admin | Formulaire Nom/Code/Élément parent ; modifier le code en ligne ; désactiver la racine | Chemins et profondeurs corrects ; code requis restauré s'il est vidé ; toute la branche désactivée | P1 | referentiels/dossiers.spec.ts |
| SOC-66 | Dossiers : erreurs et déplacement | A > B, un dossier désactivé | Sans code ; doublon ; parent inconnu ou désactivé ; déplacements | Bouton inactif ; 409 ; 400 « Élément parent introuvable » ; 400 « Déplacement cyclique interdit » ; déplacement vers la racine recalcule le chemin | P2 | referentiels/dossiers.spec.ts |
| SOC-67 | Plan de classement : nominal et erreurs | Admin | Racine sans code, rubrique cotée, code vidé, renommage, suppression ; appels API invalides | Code remis à null ; `{deactivated:true,count:2}` ; 400 et 404 | P1 | referentiels/plans-classement.spec.ts (fixme pour une cote en double : question) |
| SOC-68 | Géolocalisation : nominal et erreurs | Admin | Nom et code requis, enfant, code en ligne, suppression ; appels API invalides | Suppression en cascade ; 400 et 404 ; clé absente de GET /roles/menus (écran masqué) | P2 | referentiels/geolocalisation.spec.ts |
| SOC-69 | Lecture partagée, écriture par menu | Rôle [/admin/dossiers] | GET et exports des 4 référentiels ; écritures ; rail « Réglages » ; écran Types par URL | 200 ; 403 ×10 ; dossiers 201/200/200 ; « Types de document » absent du panneau ; écran « Accès refusé » | P1 | referentiels/permissions.spec.ts |

## Paramétrage e-mail (sans SMTP)

| Id | Scénario | Préconditions | Étapes | Résultat attendu | Priorité | Spec |
|---|---|---|---|---|---|---|
| SOC-70 | Enregistrer l'identité et la retrouver après rechargement | Admin | Saisir organisation, e-mail et site, Enregistrer, recharger ; vider un champ | PUT 200 et « Paramétrage enregistré » ; aperçu mis à jour pendant la saisie ; valeurs relues ; un champ vidé devient null | P1 | parametres/email-template.spec.ts |
| SOC-71 | Saisie invalide bloquée par l'écran | Admin | E-mail invalide ; site `ftp://…` puis `www.…` | Messages de validation ; aucun PUT émis | P2 | parametres/email-template.spec.ts |
| SOC-72 | Validation de l'API, mise à jour partielle | Admin | PUT d'URL invalides, d'e-mail invalide, de 201 caractères, de clé hors contrat ; PUT partiel | 400 sans écriture ; champ absent conservé ; chaîne blanche devient null | P2 | parametres/email-template.spec.ts |
| SOC-73 | Déposer un logo PNG | Admin, aucun logo | Envoyer un PNG de 1 px, recharger | POST 201 et « Logo mis à jour » ; boutons « Remplacer » et « Retirer » ; image réellement affichée | P1 | parametres/email-template.spec.ts |
| SOC-74 | Logo refusé (format, poids, absence) | Admin | API puis écran : SVG ; 1 Mo + 1 octet ; aucun fichier | 400 avec message exact ; à l'écran, motif lisible et logo inchangé | P2 | parametres/email-template.spec.ts (fixme « question » : refus local sans envoi) |
| SOC-75 | Retirer le logo après confirmation | Logo déposé | « Retirer » puis Annuler ; « Retirer » puis confirmer | Annuler : aucun DELETE ; confirmer : DELETE 200, « Logo retiré », GET du logo en 404 | P1 | parametres/email-template.spec.ts |
| SOC-76 | Accès refusé sans le menu | Utilisateur [/search] ; délégué titulaire du menu | 4 appels API ; rail ; accès direct | 403 ×4 ; logo servi à la session ; le délégué peut paramétrer ; pas de module « Réglages » ; GET du paramétrage en 403 ; écran « Accès refusé » | P1 | parametres/email-template.spec.ts |
| SOC-77 | Le logo par identifiant d'organisation est public | Logo déposé, puis retiré | Client sans jeton | Paramétrage 401 (témoin) ; `logo` 404 ; `logo/:slug` 200 `image/png` avec cache public ; sans logo, 404 | P1 | parametres/email-template.spec.ts |

## Tableaux de bord

| Id | Scénario | Préconditions | Étapes | Résultat attendu | Priorité | Spec |
|---|---|---|---|---|---|---|
| SOC-78 | Agencement par défaut | Nouvel utilisateur avec /dashboards | Connexion, ouvrir /dashboards | `parDefaut` vrai, 5 widgets aux positions livrées, période de 30 jours | P1 | dashboards/dashboards-ui.spec.ts |
| SOC-79 | Le filtre de période relance l'agrégat | Idem | « 7 j », « Année », « Aujourd'hui », « Perso. », puis Personnaliser | Requêtes overview aux bonnes bornes ; filtre masqué en mode édition | P2 | dashboards/dashboards-ui.spec.ts |
| SOC-79 | Période personnalisée | Nouvel utilisateur avec /dashboards | « Personnalisée », saisir « Date de début » et « Date de fin » | Requête overview à ces bornes ; période affichée en toutes lettres | P2 | dashboards/dashboards-ui.spec.ts |
| SOC-80 | Ajouter un widget par la modale | Agencement sans `evolution` | Personnaliser, Ajouter un widget, Ajouter, Enregistrer, recharger | Seul le widget absent est proposé ; PUT 200 et « Tableau de bord enregistré » ; widget conservé | P1 | dashboards/dashboards-ui.spec.ts |
| SOC-81 | Retirer un widget ; Annuler sans effet | Agencement par défaut | Retirer puis Annuler ; Retirer puis Enregistrer, recharger | Annuler : aucun PUT ; Enregistrer : retrait conservé | P1 | dashboards/dashboards-ui.spec.ts |
| SOC-82 | Disposition personnalisée conservée | Disposition posée par l'API | PUT de positions, GET, ouvrir l'écran | Positions relues à l'identique, ordre respecté à l'écran | P1 | dashboards/dashboards-ui.spec.ts |
| SOC-82 | Glisser et redimensionner à la souris | Agencement posé par l'API | Personnaliser, glisser l'en-tête d'une demi-grille (ou tirer le coin inférieur droit de 2 colonnes et 2 lignes), Enregistrer | PUT avec les positions ou w/h nouveaux, relus par GET | P2 | dashboards/dashboards-ui.spec.ts |
| SOC-83 | Réinitialiser | Disposition « kpis seul » | Personnaliser, Réinitialiser, confirmer | DELETE 200, « Agencement par défaut rétabli », 5 widgets | P1 | dashboards/dashboards-ui.spec.ts |
| SOC-84 | Isolation entre utilisateurs | Deux nouveaux utilisateurs | A personnalise ; B lit, personnalise, réinitialise | B garde le défaut ; A reste intact | P1 | dashboards/dashboards-api.spec.ts |
| SOC-85 | PUT layout : filtrage, bornes, refus | Utilisateur avec /dashboards | Widget inconnu, doublon, tailles minimales, corps mal formés, liste vide, x + w > 12 | Inconnu écarté, doublon fusionné, minima appliqués ; 400 sans écriture ; liste vide ramène le défaut ; x + w ≤ 12 | P2 | dashboards/dashboards-api.spec.ts |
| SOC-86 | Sans /dashboards : 403 sur l'agencement ; droit rendu, disposition retrouvée | Utilisateurs restreints | GET/PUT/DELETE ; retrait puis restitution du droit | 403 ×3 ; disposition intacte après restitution | P1 | dashboards/dashboards-api.spec.ts |
| SOC-87 | Sans /dashboards : statistiques refusées ; accueil | Utilisateur [/search] | POST overview, targets, export ; menu accordé ; connexion, racine, /dashboards | 403 ×3 puis 200 ×3 ; arrivée sur /search ; « Accès refusé » par URL ; pas d'entrée au menu | P1 | dashboards-api.spec.ts ; dashboards-ui.spec.ts |
| SOC-88 | Export et validation des filtres | Admin | Export csv, xlsx, pdf ; filtres invalides | Bon type de contenu ; 400 (jamais 500) pour un format ou une date inexistante ; 29/02/2024 accepté | P2 | dashboards/dashboards-api.spec.ts |
| SOC-96 | Galerie du design system | Admin | Ouvrir /design | Titre et sections affichés, aucune exception | P3 | dashboards/design.spec.ts |
| SOC-97 | Contrôle visuel et accessibilité de chaque écran du socle | Espace neuf avec données fictives créées par l’API ; session anonyme pour la connexion | Ouvrir chaque écran (dont fiche utilisateur et formulaire de rôle), tableaux de bord et utilisateurs aussi en arabe et en 390x844 | Ni erreur, ni débordement, ni clé brute ; aucune violation axe « serious » ou « critical » | P2 | ecrans.spec.ts |
| SOC-98 | Champs atteints par leur libellé | Compte à identifiant libre ; admin | Sur /profil (identité, preuve d’adresse), /design (formulaire) et la confidentialité des utilisateurs, viser chaque champ par son nom accessible et le remplir | Chaque champ est trouvé et saisi ; les cases de sélection sont nommées | P2 | libelles.spec.ts |
| SOC-99 | Graphiques avec données, arabe et français | Espace neuf ; agrégat simulé (valeurs 0 et 1, 30 jours) | Ouvrir /dashboards en 1280 px, capturer | Graphiques dessinés, ni erreur ni débordement ; axes relus sur les captures | P2 | dashboards/graphiques.spec.ts |
| SOC-101 | Mise en page des tableaux de bord | Espace neuf | À 1280 px, mesurer l’écart sous les chiffres clés ; à 390 px, choisir « Année » dans le filtre | Écart de 24 px au plus ; filtre en liste, aucun défilement horizontal, requête depuis le 1er janvier | P2 | dashboards/dashboards-ui.spec.ts |
| SOC-102 | Identifiant très long à 1280 px | Espace neuf ; compte à identifiant long | Ouvrir /admin/users | Identifiant coupé, complet au survol ; aucune colonne sous la colonne d’actions | P2 | users/utilisateurs-ecran.spec.ts |

## Journal d'audit

| Id | Scénario | Préconditions | Étapes | Résultat attendu | Priorité | Spec |
|---|---|---|---|---|---|---|
| SOC-89 | Consultation du journal | — | PUT du gabarit, puis lecture du journal | Action tracée | P3 | audit/journal-audit.spec.ts (fixme : aucun écran ni API de consultation ; le gabarit et l'agencement n'écrivent pas au journal) |

## Socle : connexion et comptes (ajouts multi-organisation)

| Id | Scénario | Préconditions | Étapes | Résultat attendu | Priorité | Spec |
|---|---|---|---|---|---|---|
| SOC-90 | Adresse demandée avant la connexion | Administrateur créé, sans session | Ouvrir /admin/users, se connecter | Passage par /login, puis arrivée sur /admin/users | P2 | auth/connexion.spec.ts |
| SOC-91 | Compte à plusieurs organisations | Compte membre de deux organisations (parcours d'invitation) | Se connecter, choisir la seconde | « Choisissez une organisation », aucune session avant le choix ; puis /dashboards dans l'organisation choisie | P1 | auth/connexion.spec.ts |
| SOC-92 | Modifier son identité | Compte à identifiant libre | Sur /profil, vider les champs puis saisir prénom et nom | Messages obligatoires ; PATCH 200, « Identité mise à jour. », fiche à jour | P2 | profil/profil.spec.ts |
| SOC-93 | Réinitialisation depuis la liste | Compte à identifiant libre | « Autres actions » > « Réinitialiser le mot de passe » | Bouton inactif sous 6 caractères ; ancien mot de passe 401, nouveau avec changement exigé | P1 | users/utilisateurs-ecran.spec.ts |
| SOC-94 | Fermer les sessions | Compte connecté | « Autres actions » > « Fermer les sessions » | Jeton déjà émis 401 SESSION_REVOKED ; le mot de passe reste valable | P1 | users/utilisateurs-ecran.spec.ts |
| SOC-95 | Son propre compte à l'écran | Administrateur connecté | Ouvrir les actions de sa ligne | Ni désactivation, ni suppression, ni fermeture de sessions, ni réinitialisation proposées | P2 | users/utilisateurs-ecran.spec.ts |
