# Scénarios à l'écran : plateforme, organisations, invitations

Module `apps/e2e/tests/plateforme`. La pile, les comptes et les fixtures sont décrits dans
[`apps/e2e/README.md`](../../apps/e2e/README.md) ; `_helpers/` ne garde que ce qui est propre au module.

## Besoins de la pile

- Aucun réglage propre : exploitant, e-mails simulés et limites de connexion sont fournis par la pile.
- PLA-25 vieillit une invitation, et PLA-36 désactive le dernier administrateur, dans la base jetable par
  `docker exec` (mode `docker` par défaut) ; ils sont mis de côté avec un PostgreSQL local ou fourni.
- Aucun compte partagé de la pile n'est modifié : chaque test ouvre ses organisations et ses comptes.
- Les routes publiques à jeton sont limitées à 30 appels par minute : sur un refus, le lien est rouvert
  après la fenêtre.
- Chaque écran du module est contrôlé par `inspecterEcran`.

## Exploitants

| Id | Scénario | Préconditions | Étapes | Résultat attendu | Priorité | Spec |
|---|---|---|---|---|---|---|
| PLA-01 | Première connexion d'un exploitant | Exploitant neuf | Se connecter, changer le mot de passe imposé | La console n'ouvre qu'après le changement ; l'ancien mot de passe ne sert plus | P1 | `exploitant-premiere-connexion.global.spec.ts` |
| PLA-02 | Saisies refusées au changement imposé | Exploitant neuf | Mot de passe court, confirmation différente, identique à l'actuel, actuel faux | Message pour chaque cas ; rien ne change | P2 | `exploitant-premiere-connexion.global.spec.ts` |
| PLA-03 | Ajouter un exploitant | Exploitant connecté | Ajouter avec un mot de passe court, un identifiant pris, puis des valeurs valides | Refus expliqués puis « Exploitant actif » | P1 | `exploitants.global.spec.ts` |
| PLA-04 | Désactiver puis réactiver | Second exploitant | Désactiver, tenter de se connecter, réactiver | Connexion refusée tant qu'il est désactivé | P1 | `exploitants.global.spec.ts` |
| PLA-05 | Dernier exploitant actif | Un seul exploitant actif | Ouvrir la liste, tenter la désactivation par l'API | Bouton grisé et explication ; refus `LAST_OPERATOR` | P1 | `exploitants.global.spec.ts` |

## Organisations

| Id | Scénario | Préconditions | Étapes | Résultat attendu | Priorité | Spec |
|---|---|---|---|---|---|---|
| PLA-10 | Ouvrir avec invitation | Exploitant connecté | Saisir la fiche et l'adresse invitée | Organisation ouverte, e-mail reçu, présente dans la liste | P1 | `tenants.spec.ts` |
| PLA-11 | Ouvrir avec un compte direct | Exploitant connecté | Choisir le compte direct, noter le mot de passe | Mot de passe montré une fois ; fermeture après la case cochée ; changement imposé | P1 | `tenants.spec.ts` |
| PLA-12 | Erreurs de saisie | Formulaire d'ouverture | Valider vide puis avec des valeurs invalides | Message sous chaque champ | P2 | `tenants.spec.ts` |
| PLA-13 | Doublons | Une organisation existe | Reprendre son nom puis son identifiant court | Refus explicite | P1 | `tenants.spec.ts` |
| PLA-14 | Recherche et filtre | Une organisation | Rechercher, filtrer par état, suspendre, filtrer | Liste conforme, message si vide | P2 | `tenants.spec.ts` |
| PLA-15 | Fiche et identité | Une organisation | Ouvrir la fiche, modifier, recharger | Valeurs conservées | P2 | `tenants.spec.ts` |
| PLA-16 | Fiche inexistante | Exploitant connecté | Ouvrir un numéro inconnu | « Ce tenant est introuvable. » et retour à la liste | P3 | `tenants.spec.ts` |

## Invitations

| Id | Scénario | Préconditions | Étapes | Résultat attendu | Priorité | Spec |
|---|---|---|---|---|---|---|
| PLA-20 | Premier administrateur, compte neuf | Organisation ouverte | Lire l'e-mail, ouvrir le lien, créer le compte | Départ de l'écran d'invitation, première page autorisée affichée ; plus d'invitation en attente ; jeton retiré de l'adresse | P1 | `invitations.spec.ts` |
| PLA-21 | Compte existant | Adresse déjà titulaire d'un compte | Ouvrir le lien, se connecter | Première page autorisée affichée ; compte rattaché à la seconde organisation | P1 | `invitations.spec.ts` |
| PLA-22 | Lien déjà utilisé | Invitation acceptée | Rouvrir le lien | Lien refusé | P1 | `invitations.spec.ts` |
| PLA-23 | Invitation révoquée | Invitation en attente | Révoquer depuis la fiche, ouvrir le lien | Lien refusé | P1 | `invitations.spec.ts` |
| PLA-24 | Invitation renvoyée | Invitation en attente | Renvoyer, ouvrir les deux liens | Seul le second fonctionne | P2 | `invitations.spec.ts` |
| PLA-25 | Lien expiré | Accès SQL à la base jetable (`E2E_PSQL_ARGV`) | Vieillir l'invitation, ouvrir le lien | Lien refusé. Mis de côté sans accès SQL | P2 | `invitations.spec.ts` |
| PLA-26 | Administrateur joignable | Organisation avec administrateur | Ouvrir la fiche ; inviter par l'API | Message explicatif ; refus `TENANT_ADMIN_REACHABLE` | P2 | `invitations.spec.ts` |
| PLA-27 | Inviter depuis la fiche | Organisation sans administrateur | Saisir l'adresse et le nom | Invitation en attente et e-mail reçu | P1 | `invitations.spec.ts` |
| PLA-28 | Compte direct depuis la fiche | Organisation sans administrateur | Créer le compte | Mot de passe provisoire affiché | P2 | `invitations.spec.ts` |
| PLA-29 | Même adresse invitée deux fois | Invitation en attente | Inviter de nouveau | Une seule ligne ; seul le dernier lien sert | P3 | `invitations.spec.ts` |
| PLA-34 | Profil par défaut de l'administrateur invité | Organisation ouverte | Accepter l'invitation, créer un espace | Profil par défaut présent ; espace créé | P1 | `invitations.spec.ts` |
| PLA-35b | Droits sur les invitations selon le profil | Administrateur et membre avec l'accès « Utilisateurs » | Émettre, renvoyer et révoquer avec un rôle ordinaire puis un rôle système | Permis au membre avec un rôle ordinaire ; rôle système réservé à l'administrateur (403 sinon) | P1 | `invitations.spec.ts` |
| PLA-36 | Renvoi quand l'émetteur n'est plus habilité | Invitation émise par un administrateur dont l'appartenance est ensuite désactivée (accès SQL à la base jetable) | Renvoyer depuis la fiche, puis inviter un administrateur de dépannage | Renvoi refusé avec le motif, invitation toujours listée ; la nouvelle invitation donne un lien acceptable | P1 | `invitations.spec.ts` |
| PLA-37 | Compte existant à mot de passe provisoire | Compte créé par un gestionnaire, adresse prouvée, invité dans une autre organisation | Ouvrir le lien, se connecter, changer le mot de passe | Aucune session avant le changement ; première page autorisée ensuite | P1 | `invitations.spec.ts` |

## Comptes

| Id | Scénario | Préconditions | Étapes | Résultat attendu | Priorité | Spec |
|---|---|---|---|---|---|---|
| PLA-30 | Mot de passe oublié | Administrateur d'une organisation | Envoyer le lien depuis Utilisateurs, choisir un mot de passe, se connecter, rouvrir le lien | Nouveau mot de passe actif ; lien à usage unique | P1 | `comptes.spec.ts` |
| PLA-31 | Lien de réinitialisation inconnu | Aucune | Ouvrir un lien forgé | Lien refusé, aucun formulaire | P2 | `comptes.spec.ts` |
| PLA-32 | Changement d'adresse | Membre dont l'identifiant n'est pas une adresse | Demander depuis le profil, ouvrir le lien | Adresse confirmée ; elle remplace l'identifiant (annoncé à l'écran, ancien identifiant refusé) | P1 | `comptes.spec.ts` |
| PLA-33 | Lien de confirmation inconnu | Aucune | Ouvrir un lien forgé sans session, puis avec une session et suivre le lien de sortie | Échec expliqué ; avec session, retour à une page autorisée | P3 | `comptes.spec.ts` |

## Bascule et suspension

| Id | Scénario | Préconditions | Étapes | Résultat attendu | Priorité | Spec |
|---|---|---|---|---|---|---|
| PLA-35 | Deux organisations | Compte dans deux organisations | Choisir à la connexion puis basculer | Organisation courante mise à jour | P1 | `bascule-suspension.spec.ts` |
| PLA-40 | Suspendre | Organisation avec administrateur | Motif, confirmation, puis connexion du membre | Historique ; connexion refusée avec un message | P1 | `bascule-suspension.spec.ts` |
| PLA-41 | Session déjà ouverte | Membre connecté | Suspendre, continuer à naviguer | Retour à la connexion en moins d'une minute, avec le motif | P1 | `bascule-suspension.spec.ts` |
| PLA-42 | Réactiver | Organisation suspendue | Réactiver avec un motif | Le membre se reconnecte | P1 | `bascule-suspension.spec.ts` |
| PLA-43 | Une suspendue sur deux | Compte dans deux organisations | Suspendre l'une, se connecter | Avis, entrée dans l'organisation active | P2 | `bascule-suspension.spec.ts` |

## Racines, IA, journal

| Id | Scénario | Préconditions | Étapes | Résultat attendu | Priorité | Spec |
|---|---|---|---|---|---|---|
| PLA-45 | Racines de connecteurs | Deux organisations | Ajouter, filtrer, doublon, recoupement, supprimer | Refus explicites, suppression confirmée | P1 | `racines.spec.ts` |
| PLA-46 | Saisies de racine refusées | Exploitant connecté | Numéro, chemin relatif, « .. », hôte avec schéma | Message pour chaque cas | P2 | `racines.spec.ts` |
| PLA-47 | IA d'une organisation | Organisation | Renseigner fournisseur, modèle, point d'accès, seuil, délai | Valeurs conservées | P1 | `ia.spec.ts` |
| PLA-48 | IA : saisies refusées | Organisation | Référence de clé, seuil et délai invalides | Message pour chaque cas | P2 | `ia.spec.ts` |
| PLA-55 | IA côté administrateur | Administrateur | Choisir le mode local avant puis après le réglage de l'exploitant | Refusé puis enregistré | P1 | `ia.spec.ts` |
| PLA-49 | Journal : détail long | Entrée au détail long | Filtrer, déplier, en large et sur téléphone | Aucune largeur ne déborde | P2 | `journal.spec.ts` |
| PLA-50 | Journal | Organisation suspendue puis réactivée | Filtrer par organisation et par action | Entrées et motif visibles | P2 | `journal.spec.ts` |
| PLA-51 | Journal : filtre invalide ou vide | Exploitant connecté | Numéro négatif puis inconnu | Message de saisie puis liste vide | P3 | `journal.spec.ts` |

## Administration de l'organisation

| Id | Scénario | Préconditions | Étapes | Résultat attendu | Priorité | Spec |
|---|---|---|---|---|---|---|
| PLA-52 | Fiche modifiée | Administrateur | Modifier, enregistrer, recharger | Valeurs conservées ; identifiant court en lecture seule | P1 | `organisation.spec.ts` |
| PLA-53 | Nom trop court | Administrateur | Enregistrer un nom d'un caractère | Message sous le champ | P2 | `organisation.spec.ts` |
| PLA-54 | Clé d'agent : cycle complet | Administrateur | Émettre, utiliser, renouveler, révoquer | Clé montrée une fois ; seule la clé active est acceptée | P1 | `organisation.spec.ts` |
| PLA-56 | Libellé de clé obligatoire | Administrateur | Émettre sans libellé | Message | P3 | `organisation.spec.ts` |

## Accès

| Id | Scénario | Préconditions | Étapes | Résultat attendu | Priorité | Spec |
|---|---|---|---|---|---|---|
| PLA-57 | Écrans de la console sans droit | Administrateur d'organisation | Ouvrir chaque écran de la console | Zone réservée, aucune donnée, aucun appel à l'API de plateforme | P1 | `acces.spec.ts` |
| PLA-58 | API de plateforme sans session d'exploitant | Aucune | Appeler sans jeton puis avec un jeton d'organisation | 401 puis 403 | P1 | `acces.spec.ts` |
| PLA-59 | Session de plateforme sur une organisation | Exploitant | Appeler les routes d'organisation | 403 | P1 | `acces.spec.ts` |
| PLA-70 | Membre non administrateur | Membre simple | Ouvrir l'administration et appeler l'API | Écran refusé (garde du menu ou message « Réservé aux administrateurs »), aucun formulaire ; 403 | P2 | `acces.spec.ts` |
| PLA-71 | Focus à la fermeture des fenêtres | Exploitant connecté, deux organisations dont une sans compte | Ouvrir au clavier l'ajout d'exploitant, la suspension, l'invitation et le compte direct ; fermer par Échap puis « Annuler » | Focus sur le bouton d'origine ; saisie vide à la réouverture | P2 | `modales.spec.ts` |
| PLA-72 | Console sans session | Aucune | Ouvrir chaque écran de la console | Retour à la connexion, aucun appel à l'API de plateforme | P1 | `acces.spec.ts` |

## Rendu

| Id | Scénario | Préconditions | Étapes | Résultat attendu | Priorité | Spec |
|---|---|---|---|---|---|---|
| PLA-80 | Console à 390 px | Exploitant connecté | Ouvrir la liste des organisations | La navigation tient en ligne sous le titre | P3 | `rendu.spec.ts` |
| PLA-81 | Téléphone en arabe | Organisation avec un numéro | Ouvrir la fiche et le profil en arabe | Le numéro reste écrit de gauche à droite | P2 | `rendu.spec.ts` |
| PLA-82 | Accessibilité de l’ouverture et de la fiche | Organisation sans administrateur | Auditer les deux écrans | Aucune violation sérieuse ni critique | P2 | `rendu.spec.ts` |
| PLA-83 | Adresse refusée par le serveur | Exploitant connecté | Ouvrir une organisation avec une adresse mal formée | La phrase de refus est écrite une seule fois | P3 | `rendu.spec.ts` |
| PLA-84 | Sélecteur d’organisation | Compte membre de deux organisations | Ouvrir le sélecteur | La pastille est séparée du nom | P3 | `rendu.spec.ts` |
| PLA-85 | Fiche en arabe à 390 px | Organisation sans administrateur | Ouvrir la fiche | Aucun titre de carte tronqué | P3 | `rendu.spec.ts` |
| PLA-86 | Libellés de la fiche à 390 px | Organisation sans administrateur | Ouvrir la fiche | Aucun mot des libellés n’est coupé | P3 | `rendu.spec.ts` |

## Étanchéité entre tenants

Une organisation garnie détient un document, un texte, deux courriers (en cours et archivé), un espace publié et
un workflow publié (`_helpers/isolation-data.ts`).

| Id | Scénario | Préconditions | Étapes | Résultat attendu | Priorité | Spec |
|---|---|---|---|---|---|---|
| PLA-60 | Listes | Deux organisations garnies | Dans chacune, ouvrir recherche, espace, suivi, recherche de courriers, espaces, conception et lancement | Chaque liste montre les objets de l'organisation et aucun de l'autre | P1 | `etancheite.spec.ts` |
| PLA-61 | Adresse directe d'un objet | Deux organisations garnies | Ouvrir dans les deux la fiche, l'éditeur, les courriers, l'espace, la publication et le workflow de la première ; publier un espace à la même adresse dans chacune | S'ouvre dans la première, introuvable dans la seconde ; la même adresse de publication ouvre l'espace de chacune | P1 | `etancheite.spec.ts` |
| PLA-62 | API : lecture par identifiant | Deux organisations garnies | Appeler les routes de détail des quatre objets, puis avec un identifiant inconnu | 200 pour l'organisation de l'objet ; ailleurs, même réponse que pour un identifiant inconnu | P1 | `etancheite.spec.ts` |
| PLA-63 | Fichiers, fiche et exports | Deux organisations garnies | Demander les fichiers, l'export DOCX, la fiche d'imputation et l'export CSV, aussi sans jeton | Servis à l'organisation seule ; 404 ailleurs, 401 sans jeton ; export limité à l'organisation | P1 | `etancheite.spec.ts` |
| PLA-64 | Recherche de documents et de courriers | Deux organisations garnies | Chercher à l'écran et par l'API un objet de la première, dans les deux | Trouvé dans la première ; aucun résultat dans la seconde, qui trouve le sien | P1 | `etancheite.spec.ts` |
| PLA-65 | Recherche d'espaces et de workflows, palette | Deux organisations garnies | Filtrer les deux listes ; saisir le libellé dans la palette de commandes | Trouvés dans leur organisation seulement ; la palette ne propose que des écrans et des actions | P2 | `etancheite.spec.ts` |
| PLA-66 | Recherche IA sans service | Deux organisations garnies, IA désactivée | Rechercher puis poser une question dans chacune | Avis « L'IA est désactivée » ; résultats de l'organisation seulement | P2 | `etancheite.spec.ts` |
| PLA-67 | API : écritures | Deux organisations garnies | Modifier, rattacher, archiver, supprimer et lancer en visant les objets de l'autre | Même refus que pour un identifiant inconnu ; objets inchangés | P1 | `etancheite.spec.ts` |
| PLA-68 | Bascule : écrans et état du navigateur | Compte administrateur de deux organisations garnies | Chercher, ouvrir un espace et les notifications, changer d'organisation, tout rouvrir | Listes, critères, notifications et fil d'Ariane de la nouvelle organisation seulement | P1 | `etancheite.spec.ts` |
| PLA-69 | Bascule : onglets et adresses déjà ouverts | Compte administrateur de deux organisations garnies | Ouvrir chaque objet dans un onglet, changer d'organisation dans un autre, revenir en arrière | Chaque onglet se recharge sur « introuvable » ; rien de l'ancienne organisation | P1 | `etancheite.spec.ts` |
