# Feature Specification: Socle multi-tenant

**Feature Branch**: `003-socle-multi-tenant`

**Created**: 2026-12-18

**Status**: Draft

**Input**: Demande « Rédiger la spec » du premier lot de la couche plateforme, à la suite de l'inventaire des fonctionnalités hors métier d'ImmoTopia remis le 2026-12-18. Description transmise à la commande : "Socle multi-tenant de DocuPro (lot 1 de la couche plateforme). Faire de DocuPro une plateforme qui sert plusieurs organisations clientes (tenants) sur une même installation, au lieu d'une installation par client. Périmètre : fiche du tenant et son cycle de vie (création en une opération par l'exploitant, suspension, réactivation) ; rattachement de toutes les données métier, de tous les fichiers et de tous les réglages à un tenant, avec isolation stricte entre tenants ; appartenance d'un utilisateur à un ou plusieurs tenants avec sélecteur ; invitations par e-mail ; gestion des collaborateurs par l'administrateur du tenant (désactiver, réactiver, réinitialiser le mot de passe, fermer les sessions, toujours un administrateur actif) ; compte exploitant (super-admin de la plateforme) et console minimale (liste et fiche des tenants) ; reprise des données de l'installation actuelle dans un premier tenant, sans perte. Hors périmètre, lots suivants : abonnements, packs, quotas, facturation, permissions fines par action, accès support au compte d'un client, export complet des données d'un tenant, inscription en libre-service, journal d'audit unifié. Référence fonctionnelle : la couche plateforme du dépôt ImmoTopia, inventoriée le 2026-12-18."

## Résumé

DocuPro sert aujourd'hui un seul client par installation. Ce lot en fait une plateforme : une même installation accueille plusieurs organisations clientes, les **tenants**, chacune dans un espace étanche. C'est le socle des lots suivants (abonnements, packs, facturation), qui s'appuient tous sur lui.

**Vocabulaire**

- **Tenant** : une organisation cliente et tout ce qui lui appartient dans DocuPro — documents, courriers, espaces, workflows, valeurs de référence, réglages, fichiers, collaborateurs.
- **Exploitant** : la personne ou l'équipe qui fait fonctionner la plateforme. Il ouvre et suspend les tenants ; il n'accède pas à leur contenu.
- **Administrateur** : le collaborateur qui gère les membres de son tenant.
- **Collaborateur** : toute personne qui travaille dans un tenant.
- **Compte** : l'identité d'une personne sur la plateforme. **Appartenance** : le lien entre un compte et un tenant ; elle porte les droits de la personne dans ce tenant.

**Ce que le lot livre**

1. Un cloisonnement strict entre tenants (Story 1).
2. La reprise d'une installation en service dans un premier tenant, sans perte (Story 2).
3. L'ouverture d'un tenant par l'exploitant et une console des tenants (Story 3).
4. La gestion des collaborateurs par l'administrateur, invitations comprises (Story 4).
5. La suspension et la réactivation d'un tenant (Story 5).
6. Un compte unique pour plusieurs tenants, avec sélecteur (Story 6).

**Hors périmètre, traité dans des lots suivants**

- Abonnements, packs, modules activables, quotas et facturation : dans ce lot, chaque tenant dispose de tous les modules, sans plafond.
- Permissions fines par action : le modèle de droits actuel est conservé et s'applique dans chaque tenant.
- Accès de l'exploitant au compte d'un client pour le support.
- Export complet et suppression des données d'un tenant.
- Inscription en libre-service, types de tenant, mot de passe oublié en libre-service, double authentification, connexion par un fournisseur d'identité.
- Journal d'audit unifié, adresse web propre à chaque tenant.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Chaque organisation travaille dans un espace étanche (Priority: P1)

En tant que **collaborateur** de l'organisation A, je ne vois, ne trouve et ne reçois que ce qui appartient à A. En tant que **responsable** de A, j'ai l'assurance qu'aucun collaborateur d'une autre organisation, ni aucun traitement lancé pour elle, n'atteint mes documents, mes courriers ou mes réglages.

**Why this priority**: C'est la promesse même d'une plateforme partagée. Pour un outil d'archivage, une seule fuite entre deux clients suffit à ruiner la confiance ; tout le reste du lot repose sur cette garantie.

**Independent Test**: Charger deux tenants A et B avec des données volontairement semblables (mêmes libellés, mêmes numéros), puis parcourir chaque voie d'accès avec un collaborateur de A en visant les éléments de B : listes, liens directs, recherche, assistant, exports, fichiers, notifications, intercalaires, dépôts automatiques. Aucun élément de B ne doit apparaître ni être modifié.

**Acceptance Scenarios**:

1. **Given** deux tenants A et B possédant chacun un dossier « Marchés 2026 », **When** un collaborateur de A ouvre une liste, une grille, une arborescence ou un tableau de bord, **Then** seuls les éléments et les totaux de A s'affichent.
2. **Given** un document de B, **When** un collaborateur de A tente de l'ouvrir par un lien direct, par son numéro ou en téléchargeant son fichier, **Then** la réponse est « introuvable », identique à celle d'un élément qui n'existe pas, et rien n'est servi.
3. **Given** un terme présent seulement dans les documents de B, **When** un collaborateur de A lance une recherche plein texte ou sémantique, **Then** aucun résultat n'est renvoyé.
4. **Given** une question posée à l'assistant ou une tâche confiée à un agent IA par un collaborateur de A, **When** la réponse ou l'action est produite, **Then** elle ne s'appuie que sur les données de A et ne peut viser aucun élément de B.
5. **Given** un export ou une statistique demandés par un collaborateur de A, **When** le résultat est produit, **Then** il ne contient que des données de A.
6. **Given** un événement survenu dans A (courrier imputé, tâche de workflow, mention), **When** une notification ou un e-mail part, **Then** seuls des collaborateurs de A le reçoivent, et l'e-mail porte le nom et le logo de A.
7. **Given** un nom de rôle, un libellé de dossier ou un numéro de courrier déjà utilisés par B, **When** A crée un élément portant le même libellé ou le même numéro, **Then** la création réussit ; la règle d'unicité continue de s'appliquer à l'intérieur de chaque tenant.
8. **Given** les réglages de A (IA, règles de masquage, présentation des e-mails, plafond de coût des agents, arrêt d'urgence), **When** l'administrateur de A les modifie, **Then** ceux de B restent inchangés.
9. **Given** un intercalaire QR imprimé par B, **When** il est numérisé dans un lot de A, **Then** il est rejeté comme un QR inconnu : la page est traitée comme une page sans QR et rien n'est rattaché à un élément de B.
10. **Given** un agent de numérisation ou un connecteur (dossier partagé, messagerie, Google Drive, Microsoft 365, WhatsApp) rattaché à A, **When** il dépose un document ou reçoit un message, **Then** l'élément arrive dans A et nulle part ailleurs.
11. **Given** un lot de plusieurs milliers de pages en cours de traitement pour A, **When** B dépose un petit lot, **Then** le lot de B démarre sans attendre la fin de celui de A, et un échec chez A n'interrompt pas B.
12. **Given** deux collaborateurs de tenants différents, **When** l'un ouvre un document en édition collaborative, **Then** l'autre ne peut ni rejoindre la séance ni en connaître l'existence.

---

### User Story 2 - Reprise d'une installation existante sans perte (Priority: P2)

En tant que **responsable d'une installation DocuPro en service**, je passe à la version multi-tenant : tout ce que contient mon installation devient le premier tenant, rien n'est perdu et mes utilisateurs continuent de travailler comme la veille.

**Why this priority**: Aucune installation en service ne peut recevoir la nouvelle version sans cette reprise. C'est aussi l'opération la plus risquée pour les documents déjà archivés, dont la valeur probante ne doit pas être entamée.

**Independent Test**: Sur une copie d'une installation en service, lancer la reprise puis comparer l'avant et l'après : nombre d'éléments par catégorie, ouverture des fichiers, validité des scellés, connexion des utilisateurs, poursuite des travaux en cours.

**Acceptance Scenarios**:

1. **Given** une installation en service, **When** la reprise se termine, **Then** le premier tenant contient, pour chaque catégorie de données, exactement le nombre d'éléments présents avant, et un rapport de reprise présente ces chiffres avant et après, ainsi que le nombre et le volume des fichiers.
2. **Given** les fichiers archivés avant la reprise, **When** on les ouvre après, **Then** chacun s'ouvre et son contenu est identique à l'octet près.
3. **Given** des documents scellés avant la reprise, **When** on vérifie leur scellé après, **Then** chaque scellé est valide sans avoir été refait.
4. **Given** un utilisateur de l'installation, **When** il se connecte après la reprise avec son identifiant et son mot de passe habituels, **Then** il entre directement, sans choisir d'organisation, et retrouve le même rôle, les mêmes menus, la même habilitation, les mêmes groupes, les mêmes droits sur les documents et ses préférences d'affichage.
5. **Given** des intercalaires QR imprimés avant la reprise, **When** ils sont numérisés après, **Then** ils sont reconnus comme avant, sans réimpression.
6. **Given** des travaux en cours (workflows, courriers en circulation, prêts, synchronisations de connecteurs), **When** la reprise se termine, **Then** chacun reprend à l'étape où il était et ses échéances gardent leur date.
7. **Given** un lien reçu par e-mail ou par notification avant la reprise, **When** son destinataire l'ouvre après, **Then** il arrive sur le même élément.
8. **Given** l'agent de numérisation et les connecteurs en service, **When** la reprise se termine, **Then** ils fonctionnent sans nouvelle configuration, ni dans DocuPro ni chez le fournisseur du service raccordé.
9. **Given** les réglages de l'installation (IA, règles de masquage, présentation des e-mails, plafond de coût des agents), **When** la reprise se termine, **Then** ils sont ceux du premier tenant, avec les mêmes valeurs.
10. **Given** une reprise demandée sans sauvegarde complète (données et fichiers) de moins de 24 heures, **When** on la lance, **Then** elle refuse de démarrer.
11. **Given** une reprise interrompue ou dont un contrôle échoue, **When** elle s'arrête, **Then** l'installation revient à son état d'avant, reste utilisable dans la version précédente, et la reprise peut être relancée sans créer de doublon.
12. **Given** une reprise réussie, **When** elle se termine, **Then** un premier compte exploitant est désigné, et aucun e-mail ni notification n'a été envoyé aux utilisateurs du fait de la reprise.

---

### User Story 3 - L'exploitant ouvre un tenant en une opération (Priority: P3)

En tant qu'**exploitant**, j'ouvre un nouveau tenant en une seule opération : je saisis l'identité de l'organisation et les coordonnées de son premier administrateur ; le tenant est aussitôt utilisable et l'administrateur est invité. Je retrouve tous les tenants dans une console.

**Why this priority**: Sans cette opération, la plateforme reste limitée au tenant repris. C'est elle qui permet d'accueillir un deuxième client.

**Independent Test**: Avec un compte exploitant, ouvrir un tenant, vérifier qu'il apparaît dans la console, accepter l'invitation de l'administrateur et constater que celui-ci crée un dossier et dépose un document sans autre préparation.

**Acceptance Scenarios**:

1. **Given** un exploitant connecté, **When** il saisit le nom, l'identifiant court, la langue et le fuseau horaire du tenant, puis le nom et l'adresse e-mail du premier administrateur, et valide, **Then** le tenant existe à l'état actif, il contient le jeu de départ d'une installation neuve (rôle d'administration donnant accès à tous les menus, valeurs de référence d'amorce, réglages par défaut), et l'administrateur reçoit une invitation valable 7 jours.
2. **Given** une ouverture dont une étape échoue, **When** l'opération s'arrête, **Then** il ne reste aucun tenant à moitié créé.
3. **Given** une ouverture validée deux fois de suite (double clic, nouvelle tentative après une coupure), **When** la seconde demande arrive, **Then** un seul tenant est créé.
4. **Given** un nom ou un identifiant court déjà pris, **When** l'exploitant valide, **Then** la création est refusée avec un message qui désigne le champ en cause.
5. **Given** une adresse d'administrateur qui possède déjà un compte, **When** le tenant est créé, **Then** aucun second compte n'est créé : la personne est invitée à rejoindre le tenant avec son compte existant.
6. **Given** un envoi d'e-mail impossible ou en échec, **When** le tenant est créé, **Then** la création aboutit quand même ; l'exploitant peut renvoyer l'invitation, ou créer directement le compte de l'administrateur avec un mot de passe provisoire.
7. **Given** la console, **When** l'exploitant l'ouvre, **Then** il voit la liste des tenants (nom, état, nombre de collaborateurs actifs, date de création, date de dernière activité), la filtre par état, y cherche un nom, et ouvre la fiche d'un tenant : identité modifiable, état, administrateurs, invitations en attente, nombre de documents, volume de fichiers, historique des suspensions.
8. **Given** un exploitant sur la fiche d'un tenant, **When** il cherche à consulter un document, un courrier ou tout autre contenu de ce tenant, **Then** aucun écran ni lien de la console ne le permet.
9. **Given** un tenant dont plus aucun administrateur ne peut se connecter, **When** l'exploitant invite un nouvel administrateur depuis la fiche, **Then** cette personne devient administrateur du tenant dès qu'elle accepte, et l'adresse de contact du tenant en est informée.
10. **Given** plusieurs comptes exploitants, **When** l'un d'eux en ajoute ou en désactive un autre, **Then** le changement s'applique, sauf pour le dernier exploitant actif, qui ne peut pas être désactivé.
11. **Given** une action de l'exploitant (ouverture, modification, suspension, réactivation, invitation d'un administrateur, ajout ou désactivation d'un exploitant), **When** elle est faite, **Then** elle est inscrite dans un journal de la plateforme (auteur, date, objet, motif), que les tenants ne voient pas.

---

### User Story 4 - L'administrateur gère les collaborateurs de son organisation (Priority: P4)

En tant qu'**administrateur**, j'invite mes collaborateurs par e-mail, je leur attribue un rôle, je les désactive ou les réactive, je réinitialise leur mot de passe et je ferme leurs sessions, sans passer par l'exploitant.

**Why this priority**: Chaque tenant doit pouvoir vivre seul dès son ouverture. La création directe d'un compte par l'administrateur existe déjà et reste disponible ; l'invitation y ajoute un parcours où chacun choisit lui-même son mot de passe.

**Independent Test**: Avec l'administrateur d'un tenant, inviter une personne, accepter l'invitation, changer son rôle, la désactiver puis la réactiver, et vérifier à chaque étape ce qu'elle peut faire.

**Acceptance Scenarios**:

1. **Given** un administrateur, **When** il invite une adresse e-mail en choisissant un rôle, **Then** la personne reçoit un e-mail au nom du tenant, avec un lien valable 7 jours, et l'invitation figure dans la liste des invitations en attente avec son échéance.
2. **Given** une personne sans compte, **When** elle ouvre le lien reçu, **Then** elle saisit son nom, choisit son mot de passe et entre dans le tenant avec le rôle prévu.
3. **Given** une personne qui a déjà un compte à cette adresse, **When** elle ouvre le lien reçu et se connecte, **Then** elle rejoint le tenant sans créer de second compte.
4. **Given** une invitation en attente, **When** l'administrateur la renvoie, **Then** un nouveau lien part pour 7 jours et l'ancien cesse de fonctionner ; **When** il la révoque, **Then** le lien cesse de fonctionner aussitôt.
5. **Given** un lien expiré, révoqué ou déjà utilisé, **When** on l'ouvre, **Then** un message explique que l'invitation n'est plus valable et invite à en demander une nouvelle.
6. **Given** une invitation envoyée à une adresse, **When** une personne connectée sous une autre adresse ouvre le lien, **Then** l'invitation est refusée : elle ne vaut que pour l'adresse invitée.
7. **Given** une adresse déjà membre du tenant, **When** l'administrateur l'invite, **Then** l'invitation est refusée avec la mention « déjà membre » ; pour toute autre adresse, la confirmation affichée est la même, que l'adresse ait ou non un compte ailleurs sur la plateforme.
8. **Given** une personne sans adresse e-mail, ou une plateforme sans envoi d'e-mail, **When** l'administrateur crée son compte directement avec un identifiant et un mot de passe provisoire, **Then** le compte est créé dans ce tenant et la personne doit changer de mot de passe à sa première connexion.
9. **Given** un collaborateur actif, **When** l'administrateur le désactive, **Then** il perd l'accès à ce tenant en moins d'une minute, sessions ouvertes comprises ; ses documents, ses traces et ses tâches en attente sont conservés ; **When** il est réactivé, **Then** il retrouve les mêmes droits.
10. **Given** un collaborateur connecté, **When** l'administrateur ferme ses sessions, **Then** il est déconnecté de tous ses appareils en moins d'une minute et doit se reconnecter.
11. **Given** un collaborateur identifié par son adresse e-mail, **When** l'administrateur réinitialise son mot de passe, **Then** la personne reçoit à cette adresse un lien pour en choisir un nouveau, et l'administrateur ne voit ni ne fixe aucun mot de passe.
12. **Given** un collaborateur créé directement avec un identifiant, **When** l'administrateur réinitialise son mot de passe, **Then** il lui fixe un mot de passe provisoire, à changer à la première connexion.
13. **Given** le dernier administrateur actif d'un tenant, **When** quiconque tente de le désactiver ou de lui retirer sa qualité d'administrateur, **Then** l'action est refusée ; deux retraits lancés en même temps ne peuvent pas laisser le tenant sans administrateur.
14. **Given** un administrateur, **When** il tente de se désactiver lui-même ou de retirer sa propre qualité d'administrateur, **Then** l'action est refusée.
15. **Given** un collaborateur dont l'administrateur change le rôle, l'habilitation, le service ou les groupes, **When** le changement est enregistré, **Then** il s'applique en moins d'une minute, sans reconnexion.
16. **Given** la liste des collaborateurs, **When** l'administrateur la consulte, **Then** il voit pour chacun son état, son rôle et sa dernière connexion à ce tenant, et rien de ce qui concerne d'autres tenants.

---

### User Story 5 - L'exploitant suspend puis réactive un tenant (Priority: P5)

En tant qu'**exploitant**, je suspends un tenant en indiquant un motif, puis je le réactive. Pendant la suspension, plus personne n'y travaille et plus rien ne s'y passe, mais rien n'est effacé.

**Why this priority**: L'exploitant doit pouvoir arrêter l'accès d'un client (fin de contrat, impayé, incident) sans toucher à ses données. Les lots d'abonnement s'appuieront sur ce mécanisme.

**Independent Test**: Suspendre un tenant qui a des collaborateurs connectés, un connecteur actif et des workflows en cours ; vérifier l'arrêt des accès et des traitements ; réactiver et vérifier que tout reprend.

**Acceptance Scenarios**:

1. **Given** un tenant actif dont des collaborateurs sont connectés, **When** l'exploitant le suspend en saisissant un motif, **Then** en moins d'une minute aucun collaborateur ne peut plus y lire ni y écrire, et chacun voit un message expliquant que l'accès de son organisation est suspendu.
2. **Given** un tenant suspendu, **When** l'heure d'un traitement automatique arrive (synchronisation d'un connecteur, échéance de workflow, rappel, envoi d'e-mail, traitement IA), **Then** il n'est pas exécuté ; un traitement mis en attente avant la suspension ne s'exécute pas non plus.
3. **Given** un tenant suspendu, **When** un agent de numérisation ou un message entrant tente d'y déposer un élément, **Then** le dépôt est refusé.
4. **Given** un tenant suspendu, **When** l'exploitant le réactive, **Then** les collaborateurs retrouvent leur accès et leurs droits sans nouvelle invitation, et les traitements automatiques reprennent.
5. **Given** des échéances arrivées à terme pendant la suspension, **When** le tenant est réactivé, **Then** chacune est traitée une seule fois, comme une échéance dépassée ; aucune action automatique (relance, escalade, sort final d'un document) n'a été exécutée pendant la suspension.
6. **Given** une personne membre d'un tenant suspendu et d'un tenant actif, **When** elle se connecte, **Then** elle travaille normalement dans le tenant actif et voit l'autre comme indisponible.
7. **Given** une suspension ou une réactivation, **When** elle est faite, **Then** son auteur, sa date et son motif figurent dans l'historique du tenant.

---

### User Story 6 - Un seul compte pour plusieurs organisations (Priority: P6)

En tant que **personne membre de plusieurs tenants** (consultant, archiviste mutualisé, agent d'un groupe), je me connecte une seule fois et je choisis l'organisation dans laquelle je travaille ; je peux en changer sans me reconnecter.

**Why this priority**: Peu de personnes sont concernées, mais sans cela elles devraient tenir un compte par organisation. Les collaborateurs membres d'un seul tenant, de loin les plus nombreux, ne voient jamais le sélecteur.

**Independent Test**: Rattacher un même compte à deux tenants avec des rôles différents, se connecter, passer de l'un à l'autre et vérifier que menus, droits, documents et notifications suivent.

**Acceptance Scenarios**:

1. **Given** un compte membre de deux tenants actifs, **When** la personne se connecte, **Then** elle choisit son organisation dans une liste (nom et logo), la dernière utilisée étant proposée en premier.
2. **Given** un compte membre d'un seul tenant, **When** la personne se connecte, **Then** elle entre directement et aucun sélecteur n'apparaît dans l'application.
3. **Given** une personne au travail dans A, **When** elle passe à B par le sélecteur, **Then** en moins de 5 secondes tout ce qui s'affiche (menus, rôle, habilitation, documents, compteur de notifications) est celui de B, sans nouvelle saisie du mot de passe.
4. **Given** un compte administrateur dans A et simple lecteur dans B, **When** la personne travaille dans B, **Then** elle n'y a aucun droit d'administration.
5. **Given** un écran resté ouvert sur A dans un onglet, **When** la personne est passée à B dans un autre onglet puis agit dans le premier, **Then** l'action s'applique à A ou est refusée avec une demande de rechargement ; elle ne s'applique jamais à B.
6. **Given** un e-mail ou une notification concernant A, **When** une personne membre de A et de B l'ouvre alors qu'elle travaille dans B, **Then** le message nomme l'organisation concernée et le lien ouvre l'élément dans A.
7. **Given** une appartenance désactivée dans A, **When** la personne se connecte, **Then** A ne lui est plus proposé et son accès à B est inchangé.
8. **Given** une personne qui n'a plus aucun tenant accessible (appartenances désactivées ou tenants suspendus), **When** elle se connecte, **Then** un message le lui explique et elle n'accède à aucune donnée.

---

### Edge Cases

- **Même adresse invitée par deux tenants en même temps** : deux invitations indépendantes, un seul compte à l'arrivée.
- **Compte repris identifié autrement que par une adresse e-mail** : il continue de fonctionner dans son tenant et le rapport de reprise le signale. Pour rejoindre un autre tenant, la personne adopte d'abord son adresse comme identifiant, en prouvant qu'elle la contrôle.
- **Identifiant choisi à la création directe** : il n'a pas la forme d'une adresse e-mail ; une adresse passe toujours par l'invitation.
- **Exploitant également membre d'un tenant** : sa qualité d'exploitant ne lui donne aucun droit dans ce tenant ; il y a les droits de son appartenance, rien de plus.
- **Fichiers identiques déposés par deux tenants** : traités indépendamment ; la détection de doublons ne compare qu'à l'intérieur d'un tenant, et supprimer l'un ne touche pas l'autre.
- **Valeur de référence créée automatiquement** (par exemple un type de fichier inconnu rencontré à l'acquisition) : elle n'apparaît que dans le tenant qui l'a fait naître.
- **Dépôt automatique dont le tenant ne peut pas être établi** (message entrant sur un connecteur inconnu ou désactivé, agent non rattaché) : refusé, jamais rangé dans un tenant par défaut.
- **Suspension pendant un dépôt en cours** : l'opération se termine entièrement ou est refusée entièrement ; aucun document partiel.
- **Tenant dont l'administrateur n'a jamais accepté l'invitation** : il reste actif et vide ; la console le signale, et l'exploitant peut renvoyer l'invitation ou inviter une autre personne.
- **Lien vers un élément d'un tenant dont la personne n'est plus membre** : « introuvable ».
- **Deux actions de l'exploitant sur le même tenant au même moment** : la dernière l'emporte, les deux sont journalisées.
- **Installation ne comptant qu'un seul tenant** : aucun choix d'organisation, aucun écran nouveau pour les collaborateurs.

## Requirements *(mandatory)*

### Functional Requirements

#### Tenants et cycle de vie (Stories 3 et 5)

- **FR-001**: Le système MUST permettre à une même installation d'accueillir plusieurs tenants, chacun doté d'une fiche : nom, identifiant court, raison sociale, logo, coordonnées (e-mail, téléphone, adresse, pays), langue par défaut, fuseau horaire, état (actif ou suspendu). Le nom et l'identifiant court MUST être uniques sur la plateforme ; l'identifiant court ne change plus après la création.
- **FR-002**: L'exploitant MUST pouvoir ouvrir un tenant en une seule opération qui crée la fiche, le jeu de départ et l'invitation du premier administrateur. L'opération MUST aboutir entièrement ou ne rien laisser.
- **FR-003**: Une ouverture répétée à l'identique (double validation, nouvelle tentative) MUST NOT créer deux tenants.
- **FR-004**: Un nouveau tenant MUST être utilisable dès son ouverture, dans l'état d'une installation neuve : rôle d'administration donnant accès à tous les menus, valeurs de référence d'amorce nécessaires à chaque module, réglages par défaut. Il MUST NOT contenir de données de démonstration ni de données d'un autre tenant.
- **FR-005**: L'exploitant MUST pouvoir suspendre un tenant, avec un motif obligatoire, et le réactiver. Chaque suspension et chaque réactivation MUST être conservée dans l'historique du tenant (auteur, date, motif).
- **FR-006**: En moins d'une minute après la suspension, le système MUST refuser toute lecture et toute écriture des collaborateurs dans ce tenant, leur afficher un message dédié, cesser d'y exécuter tout traitement automatique (y compris ceux mis en attente avant la suspension) et refuser tout dépôt entrant. Aucune donnée n'est effacée.
- **FR-007**: À la réactivation, le système MUST rendre aux collaborateurs leur accès et leurs droits sans nouvelle invitation, reprendre les traitements automatiques et traiter une seule fois chaque échéance arrivée à terme pendant la suspension.
- **FR-008**: Le système MUST NOT proposer la suppression d'un tenant dans ce lot.
- **FR-009**: L'administrateur d'un tenant MUST pouvoir modifier le nom, le logo et les coordonnées de son organisation ; il ne peut modifier ni l'identifiant court ni l'état.

#### Cloisonnement (Story 1)

- **FR-010**: Toute donnée métier, tout fichier et tout réglage MUST appartenir à un tenant et à un seul. Seuls les catalogues fixes livrés avec le produit (par exemple la liste des menus, les niveaux de droit, les catégories d'intercalaire) sont communs à tous les tenants, qui ne peuvent pas les modifier.
- **FR-011**: Un collaborateur MUST NOT pouvoir lire, trouver, modifier, exporter ni recevoir un élément d'un tenant dont il n'est pas membre actif, par quelque voie que ce soit : écrans, liens directs, recherche plein texte et sémantique, assistant et agents IA, exports, statistiques, notifications, e-mails, téléchargement de fichiers, édition collaborative.
- **FR-012**: Une tentative d'accès à un élément d'un autre tenant MUST recevoir la même réponse que pour un élément inexistant.
- **FR-013**: Le cloisonnement MUST être actif en permanence : aucun réglage ne permet de le désactiver ni de le réduire à un simple signalement.
- **FR-014**: Les règles d'unicité métier (libellés, codes, numéros de courrier, noms de rôle, noms d'espace) et les numérotations MUST s'appliquer à l'intérieur de chaque tenant, indépendamment des autres.
- **FR-015**: Les fichiers de chaque tenant MUST être rangés séparément de ceux des autres, de sorte que le volume occupé par un tenant soit mesurable et que ses fichiers puissent être sauvegardés à part.
- **FR-016**: Les réglages aujourd'hui uniques pour l'installation (IA, règles de masquage, présentation des e-mails, plafond de coût des agents, arrêt d'urgence) MUST devenir propres à chaque tenant.
- **FR-017**: Tout traitement automatique (acquisition, reconnaissance de texte, IA, synchronisation, échéances, rappels, gouvernance) MUST s'exécuter pour le compte d'un seul tenant, et ce qu'il produit MUST appartenir à ce tenant.
- **FR-018**: Le traitement en masse d'un tenant MUST NOT bloquer celui des autres, et l'échec d'un traitement chez un tenant MUST NOT interrompre ceux des autres.
- **FR-019**: Un agent de numérisation ou un connecteur MUST être rattaché à un seul tenant, par l'administrateur de ce tenant ; ce qu'il dépose ou reçoit MUST arriver dans ce tenant uniquement. Un dépôt dont le tenant ne peut pas être établi MUST être refusé.
- **FR-020**: Un intercalaire QR MUST n'être honoré que dans le tenant qui l'a émis.
- **FR-021**: La détection de doublons et toute comparaison de contenus MUST se limiter au tenant.
- **FR-022**: Une vérification automatique MUST précéder chaque livraison et échouer dans deux cas : une catégorie de données ou un point d'accès n'est classé ni « tenant » ni « plateforme » ; une tentative d'accès croisé entre deux tenants de test aboutit.

#### Comptes, appartenances et sélecteur (Story 6)

- **FR-023**: Chaque compte MUST avoir un identifiant de connexion unique sur toute la plateforme, de l'une des deux sortes suivantes : une adresse e-mail, pour un compte né d'une invitation ; un identifiant libre, qui n'a pas la forme d'une adresse, pour un compte créé directement par un administrateur. Les identifiants des comptes repris restent valables tels quels.
- **FR-024**: Une personne invitée à une même adresse e-mail par plusieurs tenants MUST disposer d'un seul compte. Seul un compte dont la personne a prouvé qu'elle contrôle l'adresse, en ouvrant un lien reçu à cette adresse, peut appartenir à plusieurs tenants ; un compte à identifiant libre n'appartient qu'à un seul tenant.
- **FR-025**: Le nom, le mot de passe et la langue MUST suivre le compte. Le rôle, la qualité d'administrateur, l'habilitation, le service, le matricule, les groupes, les droits sur les documents, les préférences d'affichage et l'état (actif ou désactivé) MUST être propres à chaque appartenance.
- **FR-026**: À la connexion, un compte qui n'a qu'un tenant accessible MUST entrer directement ; un compte qui en a plusieurs MUST choisir, le dernier utilisé étant proposé en premier. Le changement de tenant en cours de session MUST se faire sans nouvelle saisie du mot de passe. À tout instant, une session n'agit que dans un seul tenant.
- **FR-027**: Une action lancée depuis un écran ouvert sur un tenant MUST s'appliquer à ce tenant ou être refusée ; elle MUST NOT s'appliquer à un autre tenant.
- **FR-028**: Tout e-mail et toute notification MUST nommer le tenant concerné, et leurs liens MUST ouvrir l'élément dans ce tenant.

#### Invitations et collaborateurs (Story 4)

- **FR-029**: L'administrateur MUST pouvoir inviter une personne par son adresse e-mail en choisissant son rôle. L'e-mail part au nom du tenant, dans la langue par défaut du tenant ; son lien est valable 7 jours, ne sert qu'une fois et ne vaut que pour l'adresse invitée.
- **FR-030**: L'administrateur MUST pouvoir consulter les invitations en attente avec leur échéance, en renvoyer une (nouveau lien de 7 jours, ancien lien invalidé) et en révoquer une (lien invalidé aussitôt).
- **FR-031**: La personne invitée MUST pouvoir accepter soit en créant son compte (nom, mot de passe), soit en se connectant à son compte existant ; le système MUST NOT créer un second compte pour une même adresse.
- **FR-032**: Lors d'une invitation, le système MUST NOT révéler à l'administrateur si l'adresse possède déjà un compte ou appartient à un autre tenant.
- **FR-033**: La création directe d'un compte par l'administrateur, avec identifiant libre et mot de passe provisoire à changer à la première connexion, MUST rester disponible, pour les personnes sans adresse e-mail et les plateformes sans envoi d'e-mail.
- **FR-034**: L'administrateur MUST pouvoir désactiver et réactiver un collaborateur. La désactivation retire l'accès à ce tenant en moins d'une minute, sessions ouvertes comprises, et ne supprime rien ; la réactivation rend les mêmes droits.
- **FR-035**: L'administrateur MUST pouvoir fermer les sessions d'un collaborateur : celui-ci est déconnecté de tous ses appareils en moins d'une minute.
- **FR-036**: L'administrateur MUST pouvoir réinitialiser le mot de passe d'un collaborateur. Pour un compte identifié par une adresse e-mail, un lien est envoyé à cette adresse, et l'administrateur MUST NOT voir ni fixer le mot de passe. Pour un compte à identifiant libre, l'administrateur fixe un mot de passe provisoire, à changer à la première connexion.
- **FR-037**: Un changement de rôle, d'habilitation, de service ou de groupes MUST s'appliquer en moins d'une minute, sans reconnexion du collaborateur.
- **FR-038**: Chaque tenant MUST garder en permanence au moins un administrateur actif : le système refuse de désactiver le dernier ou de lui retirer sa qualité, y compris lorsque deux retraits sont lancés en même temps. Un administrateur ne peut ni se désactiver lui-même ni retirer sa propre qualité d'administrateur.
- **FR-039**: La liste des collaborateurs d'un tenant MUST présenter pour chacun son état, son rôle et sa dernière connexion à ce tenant, et MUST NOT montrer quoi que ce soit de ses autres tenants.

#### Exploitant et console (Story 3)

- **FR-040**: La qualité d'exploitant MUST être distincte de toute appartenance et MUST NOT donner accès au contenu d'un tenant.
- **FR-041**: L'exploitant MUST disposer d'une console : la liste des tenants (nom, état, nombre de collaborateurs actifs, date de création, date de dernière activité) avec recherche par nom et filtre par état ; la fiche de chaque tenant (identité modifiable, état, administrateurs, invitations en attente, nombre de documents, volume de fichiers, historique des suspensions).
- **FR-042**: L'exploitant MUST pouvoir inviter un administrateur pour un tenant, afin de dépanner un tenant qui n'en a plus de joignable ; l'adresse de contact du tenant MUST en être informée.
- **FR-043**: Le système MUST gérer plusieurs comptes exploitants : un exploitant peut en ajouter ou en désactiver un autre, jamais le dernier actif. Une installation neuve MUST démarrer avec un premier compte exploitant et sans aucun tenant.
- **FR-044**: Toute action de l'exploitant MUST être inscrite dans un journal de la plateforme (auteur, date, objet, motif), invisible des tenants et non modifiable depuis l'application.

#### Reprise d'une installation existante (Story 2)

- **FR-045**: La reprise MUST placer l'intégralité des données, des fichiers, des réglages et des comptes de l'installation dans un premier tenant, sans perte ni modification de contenu.
- **FR-046**: La reprise MUST produire un rapport : décomptes avant et après par catégorie de données, nombre et volume des fichiers, résultat des contrôles (ouverture des fichiers, validité des scellés) et anomalies relevées (par exemple les comptes sans adresse e-mail).
- **FR-047**: Après la reprise, chaque utilisateur MUST garder son identifiant, son mot de passe, son rôle, son habilitation, ses groupes, ses droits sur les documents et ses préférences.
- **FR-048**: Après la reprise, les intercalaires QR déjà imprimés, les liens déjà envoyés, les travaux en cours (workflows, courriers, prêts, synchronisations), l'agent de numérisation et les connecteurs MUST continuer de fonctionner sans intervention.
- **FR-049**: Après la reprise, tout scellé existant MUST rester valide sans être refait, et le contenu de chaque fichier MUST être identique à l'octet près.
- **FR-050**: La reprise MUST refuser de démarrer sans sauvegarde complète de moins de 24 heures. Interrompue ou en échec, elle MUST rendre l'installation à son état d'avant ; elle MUST pouvoir être relancée sans créer de doublon.
- **FR-051**: La reprise MUST désigner un premier compte exploitant et MUST NOT envoyer d'e-mail ni de notification aux utilisateurs.
- **FR-052**: Une installation qui ne compte qu'un tenant MUST se comporter, pour ses collaborateurs, comme avant ce lot : aucun choix d'organisation, mêmes écrans, mêmes parcours.

#### Précisions issues de la relecture (2026-12-18, elles priment sur toute formulation contraire ci-dessus)

- **FR-053**: Les données d'identité d'un compte (identifiant, adresse, mot de passe, nom, langue) MUST n'être modifiables que par la personne elle-même ou par l'exploitant ; l'administrateur d'un tenant MUST NOT pouvoir les modifier pour un compte rattaché à plusieurs tenants. Sa réinitialisation de mot de passe, sa fermeture de sessions et sa désactivation MUST se limiter à l'appartenance dans son tenant : le mot de passe et les sessions de la personne dans les autres tenants ne sont pas touchés ; un lien de réinitialisation ne part que pour un compte à adresse prouvée.
- **FR-054**: Une adresse e-mail MUST NOT servir à identifier ni à rattacher un compte tant qu'elle n'a pas été prouvée par un lien reçu à cette adresse. Un compte à identifiant libre, repris ou créé directement, peut porter une adresse de contact non prouvée : elle n'est jamais utilisée pour la détection d'un compte existant, ni pour le rattachement d'une invitation. Les comptes repris sont tous dans ce cas jusqu'à leur preuve.
- **FR-055**: Une personne MUST pouvoir convertir elle-même son compte à identifiant libre en compte à adresse prouvée : elle saisit son adresse, ouvre le lien reçu, et l'adresse devient son identifiant. Si l'adresse appartient déjà à un autre compte, la conversion est refusée sans fusion ; l'exploitant peut traiter le cas à la main.
- **FR-056**: Le système MUST répondre de la même manière, côté administrateur de tenant, qu'un identifiant libre ou un nom d'organisation soit libre ou déjà pris ailleurs sur la plateforme : un échec générique (« identifiant indisponible », « nom indisponible ») qui ne distingue pas un tenant d'un autre. Seul l'exploitant voit la cause exacte.
- **FR-057**: Dans les réglages d'IA, l'administrateur du tenant MUST pouvoir régler le mode d'usage et les règles de masquage ; le fournisseur, l'adresse du service, les clés communes et toute adresse du réseau interne MUST rester réservés à l'exploitant. Un tenant ne reçoit jamais la clé commune hors des fournisseurs choisis par l'exploitant.
- **FR-058**: Les racines de dossiers partagés, les hôtes internes autorisés et leurs listes MUST être fixés par l'exploitant seul. Chaque racine MUST être attribuée à un seul tenant ; une source ne peut ni recouper la racine d'un autre tenant, ni englober le coffre des fichiers archivés.
- **FR-059**: Chaque agent de numérisation MUST avoir sa propre clé, émise par l'administrateur de son tenant, révocable, renouvelable et attachée à ce seul tenant. La clé unique d'installation actuelle est rattachée au premier tenant à la reprise et cesse de valoir dès qu'une clé propre la remplace.
- **FR-060**: L'adresse du logo servi dans les e-mails MUST désigner le tenant concerné sans session (identifiant court dans l'adresse) et ne servir que le logo de ce tenant.
- **FR-061**: Un QR dont la cible n'existe pas dans le tenant de l'acquisition MUST être rejeté : la page est traitée comme une page sans QR et l'incident est noté dans le rapport du lot. C'est une exigence nouvelle de ce lot.
- **FR-062**: Pendant une suspension, rien n'est exécuté automatiquement ; à la réactivation, les échéances arrivées à terme sont signalées aux responsables du tenant et leurs actions irréversibles (destruction, sort final) MUST attendre une validation humaine. Un message entrant que le canal ne conserve pas peut être perdu ; l'exploitant en est averti dans l'historique du tenant.
- **FR-063**: Les journaux d'audit, de décisions IA et d'événements de workflow, l'historique de l'assistant, les brouillons et les notifications MUST appartenir à un tenant et suivre l'appartenance, non le compte.
- **FR-064**: Un compte qui n'a qu'un tenant actif et au moins un tenant suspendu MUST voir, à sa connexion, un message indiquant que l'accès à l'autre organisation est suspendu, puis entrer directement dans le tenant actif.
- **FR-065**: Dans une installation à un seul tenant, l'usage quotidien des collaborateurs MUST rester inchangé ; seuls la reprise, l'invitation, la réinitialisation par lien et la conversion d'identifiant ajoutent des écrans.
- **FR-066**: L'accès de l'exploitant au contenu d'un tenant, y compris par un compte qu'il aurait créé ou invité, MUST être impossible dans ce lot : l'invitation d'un administrateur de dépannage exige l'accord écrit de l'adresse de contact du tenant et n'est jamais accompagnée d'un mot de passe connu de l'exploitant.

### Key Entities *(include if feature involves data)*

- **Tenant** : organisation cliente ; porte nom, identifiant court, raison sociale, logo, coordonnées, langue par défaut, fuseau horaire, état (actif / suspendu), date de création, date de dernière activité et historique des suspensions (auteur, date, motif).
- **Compte** : identité d'une personne sur la plateforme ; porte l'identifiant de connexion (adresse e-mail ou identifiant libre), l'indication que l'adresse a été prouvée, le nom, le mot de passe et la langue.
- **Appartenance** : lien entre un compte et un tenant ; porte rôle, qualité d'administrateur, habilitation, service, matricule, groupes, préférences d'affichage, état (actif / désactivé) et date de dernière connexion à ce tenant.
- **Invitation** : proposition faite à une adresse e-mail de rejoindre un tenant avec un rôle ; porte émetteur, échéance et état (en attente / acceptée / expirée / révoquée).
- **Exploitant** : qualité attachée à un compte, distincte de toute appartenance.
- **Journal de la plateforme** : trace des actions de l'exploitant (auteur, date, objet, motif).
- **Jeu de départ** : ce que reçoit un tenant à son ouverture — rôle d'administration, valeurs de référence d'amorce, réglages par défaut.
- **Réglages du tenant** : IA, règles de masquage, présentation des e-mails, plafond de coût des agents, arrêt d'urgence.
- **Catalogue de la plateforme** : liste fixe livrée avec le produit, commune à tous les tenants.
- **Raccordement** : agent de numérisation ou connecteur, rattaché à un seul tenant.
- **Rapport de reprise** : résultat de la reprise d'une installation — décomptes avant et après, contrôles, anomalies.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Sur une campagne menée avec deux tenants de test et couvrant 100 % des points d'accès et 100 % des catégories de données, aucune lecture ni écriture croisée n'aboutit (0 fuite).
- **SC-002**: 100 % des catégories de données et des points d'accès sont classés « tenant » ou « plateforme » ; la vérification qui précède une livraison échoue dès qu'un seul ne l'est pas.
- **SC-003**: Après la reprise d'une installation en service, 100 % des décomptes par catégorie sont identiques, 100 % des fichiers s'ouvrent avec un contenu identique et 100 % des scellés sont valides.
- **SC-004**: 100 % des utilisateurs actifs d'une installation reprise se connectent avec leurs identifiants habituels et retrouvent leurs droits, sans étape nouvelle ni recours au support.
- **SC-005**: La reprise de la plus volumineuse installation en service tient dans une fenêtre d'arrêt de 8 heures.
- **SC-006**: L'exploitant ouvre un tenant en moins de 3 minutes de saisie ; l'administrateur invité crée son premier dossier et dépose son premier document moins de 10 minutes après avoir ouvert son invitation, sans aide.
- **SC-007**: Une désactivation, une fermeture de sessions, un changement de droits ou une suspension prend effet en moins d'une minute dans 100 % des cas testés.
- **SC-008**: Sur un même jeu de données, les écrans les plus utilisés (liste des documents, recherche, ouverture d'un document) ne sont pas ralentis de plus de 10 % par rapport à la version précédente.
- **SC-009**: Avec 50 tenants actifs sur la plateforme, les délais constatés par un tenant restent ceux qu'il aurait seul, à 10 % près.
- **SC-010**: Pendant qu'un tenant traite un lot de 5 000 pages, un lot de 10 pages déposé par un autre tenant démarre en moins de 2 minutes.
- **SC-011**: Aucun tenant ne se retrouve sans administrateur actif (0 cas), y compris sous retraits simultanés.
- **SC-012**: 90 % des personnes invitées terminent l'acceptation de leur invitation au premier essai.
- **SC-013**: Le passage d'un tenant à un autre prend moins de 5 secondes.
- **SC-014**: Les collaborateurs d'une installation à un seul tenant ne rencontrent aucun écran ni aucune étape supplémentaire dans leur usage quotidien.

## Assumptions

- **Étendue du cloisonnement** : il porte sur toute l'application telle qu'elle existe au 2026-12-18 — Docu-Archives, Docu-Courriers, Docu-GED, Docu-Flow, l'Assistant et leurs traitements automatiques — soit, pour ordre de grandeur, environ 90 catégories de données et 370 points d'accès.
- **Accès à la plateforme** : une seule adresse web pour tous les tenants ; l'organisation se choisit après la connexion. Une adresse propre à chaque tenant est hors périmètre.
- **Identifiants de connexion** : l'adresse e-mail identifie les comptes nés d'une invitation ; l'identifiant libre reste possible pour les personnes sans adresse, comme aujourd'hui. Les comptes repris gardent leur identifiant actuel.
- **Exploitant sans accès au contenu** : dans ce lot, l'exploitant ne lit aucun document d'un tenant. L'accès de support, encadré et tracé, relève d'un lot ultérieur.
- **Moyens techniques communs** : le service d'IA, le serveur d'envoi des e-mails et l'identité de signature des scellés restent ceux de la plateforme, tenus par l'exploitant. Les autorisations d'accès des connecteurs restent propres à chaque connecteur, donc à chaque tenant.
- **Modèle de droits** : menus par rôle, droits par type de document et par document, niveaux de confidentialité sont conservés tels quels et s'appliquent à l'intérieur de chaque tenant.
- **Envoi d'e-mails** : les invitations et les liens de réinitialisation supposent un envoi d'e-mails en service. Sans lui, la création directe d'un compte avec mot de passe provisoire reste la voie d'entrée.
- **Langue et fuseau horaire du tenant** : ils servent aux e-mails d'invitation et aux dates des messages et documents produits sans intervention d'un utilisateur. À la reprise, le premier tenant reçoit les valeurs de l'installation.
- **Installation à un seul tenant** : ce mode reste pris en charge durablement, pour les installations chez le client.
- **Cibles chiffrées** : 7 jours de validité d'une invitation, 1 minute de prise d'effet, 50 tenants, 8 heures de fenêtre de reprise et 10 % d'écart de délai sont des valeurs de départ, à ajuster au moment du plan si une mesure les contredit.
- **Appuis pour les lots suivants** : la suspension servira aux abonnements, les indicateurs de volume aux quotas, le journal de la plateforme au journal d'audit unifié.
- **Référence fonctionnelle** : la couche plateforme d'ImmoTopia, dont les modèles, les règles et les écrans servent d'exemple ; son code n'est pas repris tel quel.
