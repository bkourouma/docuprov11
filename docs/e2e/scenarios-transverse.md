# Scénarios E2E — transverse (TRV)

Chemins relatifs à `apps/e2e/`. La table des routes balayées est
`tests/transverse/_helpers/routes.ts`. Ces specs n'ont pas encore été exécutées sur la pile.

| Id | Scénario | Préconditions | Étapes | Résultat attendu | Priorité | Spec |
|---|---|---|---|---|---|---|
| TRV-01 | Balayage de toutes les routes, ordinateur, français | Pile montée ; identité selon la route (administrateur, exploitant ou anonyme) | Ouvrir chaque route de la table ; inspecter | Écran attendu (ou redirection prévue), sans écran d'échec, erreur, clé brute, texte non traduit ni débordement | P1 | `tests/transverse/balayage-ordinateur-fr.spec.ts` |
| TRV-02 | Balayage de toutes les routes, mobile 375 px, français | Pile montée ; identité selon la route (administrateur, exploitant ou anonyme) | Idem en 375 x 812 | Écran attendu (ou redirection prévue), sans écran d'échec, erreur, clé brute, texte non traduit ni débordement | P1 | `tests/transverse/balayage-mobile-fr.spec.ts` |
| TRV-03 | Balayage de toutes les routes, ordinateur, arabe | Pile montée ; identité selon la route (administrateur, exploitant ou anonyme) | Idem avec la langue arabe | Écran attendu (ou redirection prévue), sans écran d'échec, erreur, clé brute, texte non traduit ni débordement ; `dir="rtl"` | P1 | `tests/transverse/balayage-ordinateur-ar.spec.ts` |
| TRV-04 | Balayage de toutes les routes, anglais | Pile montée ; identité selon la route (administrateur, exploitant ou anonyme) | Idem avec la langue anglaise | Écran attendu (ou redirection prévue), sans écran d'échec, erreur, clé brute, texte non traduit ni débordement | P2 | `tests/transverse/balayage-ordinateur-en.spec.ts` |
| TRV-05 | Balayage de toutes les routes, espagnol | Pile montée ; identité selon la route (administrateur, exploitant ou anonyme) | Idem avec la langue espagnole | Écran attendu (ou redirection prévue), sans écran d'échec, erreur, clé brute, texte non traduit ni débordement | P2 | `tests/transverse/balayage-ordinateur-es.spec.ts` |
| TRV-06 | Accessibilité de chaque écran | Pile montée ; identité selon la route (administrateur, exploitant ou anonyme) | Ouvrir chaque route ; auditer (WCAG 2.1 A et AA) | Aucune violation « serious » ou « critical » | P2 | `tests/transverse/accessibilite.spec.ts` |
| TRV-07 | La table des routes est complète | Sources du web | Comparer les `page.tsx` à la table | Aucune page absente, aucune route fictive, un résolveur par route dynamique | P1 | `tests/transverse/table-des-routes.spec.ts` |
| TRV-10 | Rail des modules et panneau | Administrateur connecté | Choisir Docu-Courriers au rail, ouvrir « Suivi des courriers », replier | Le rail ne navigue pas ; le panneau navigue puis se replie | P1 | `tests/transverse/navigation.spec.ts` |
| TRV-11 | Tiroir mobile | Administrateur connecté, 375 px | Ouvrir, fermer par Échap, rouvrir, naviguer | Le tiroir se referme après Échap et après navigation | P1 | `tests/transverse/navigation.spec.ts` |
| TRV-12 | Palette de commandes au clavier | Administrateur connecté | Ctrl+K, saisir, flèches, Entrée | La sélection suit les flèches ; Entrée ouvre l’écran | P2 | `tests/transverse/navigation.spec.ts` |
| TRV-13 | Palette fermée par Échap | Administrateur connecté | Focus sur le déclencheur, Ctrl+K, Échap | Palette fermée, focus rendu au déclencheur | P2 | `tests/transverse/navigation.spec.ts` |
| TRV-14 | Retour arrière du navigateur | Administrateur connecté | Enchaîner deux écrans, reculer deux fois, avancer | URL et fil d’Ariane suivent | P2 | `tests/transverse/navigation.spec.ts` |
| TRV-15 | Page inconnue | Administrateur connecté | Ouvrir une adresse inexistante ; « Retour à l’accueil » | Écran « Cette page n’existe pas » ; lien vers `/` | P2 | `tests/transverse/navigation.spec.ts` |
| TRV-20 | Session expirée en cours d’usage | Administrateur connecté | Invalider le jeton, naviguer, se reconnecter | `/login?...&expired=1`, message, puis retour à la page demandée | P1 | `tests/transverse/session-et-pannes.spec.ts` |
| TRV-21 | Jeton effacé | Administrateur connecté | Effacer le jeton, recharger | Connexion avec la page à retrouver (`next`) | P2 | `tests/transverse/session-et-pannes.spec.ts` |
| TRV-22 | Coupure réseau | Administrateur connecté | Abandonner les appels `/api`, ouvrir Rôles, rétablir, « Réessayer » | Échec dit, puis liste rechargée | P1 | `tests/transverse/session-et-pannes.spec.ts` |
| TRV-23 | `/auth/me` en erreur 500 | Administrateur connecté | Simuler la panne, ouvrir, rétablir, « Réessayer » | « Votre session n’a pas pu être chargée », aucun menu, puis reprise | P1 | `tests/transverse/session-et-pannes.spec.ts` |
| TRV-24 | Langue conservée après rechargement | Espace neuf | Passer en arabe, recharger, passer en anglais, recharger | Langue et sens d’écriture conservés | P2 | `tests/transverse/session-et-pannes.spec.ts` |
| TRV-30 | Assistant : proposer, confirmer, exécuter | Espace neuf, un espace documentaire, IA simulée active | Demander un brouillon, confirmer | Rien avant confirmation ; ensuite « Appliquée » et document créé | P1 | `tests/transverse/assistant.spec.ts` |
| TRV-31 | Assistant : refuser une proposition | Espace neuf, un espace documentaire, IA simulée active | Demander un brouillon, refuser | « Refusée », aucun document | P1 | `tests/transverse/assistant.spec.ts` |
| TRV-32 | Assistant : IA en panne | Espace neuf, IA simulée répondant 503 | Envoyer un message | Message d’indisponibilité, aucune proposition | P2 | `tests/transverse/assistant.spec.ts` |
| TRV-33 | Assistant : IA désactivée | Espace neuf sans IA | Envoyer un message | Message d’indisponibilité, aucun appel au modèle | P2 | `tests/transverse/assistant.spec.ts` |
| TRV-34 | Assistant absent sans le menu | Compte dont le rôle n’a pas l’assistant | Chercher le bouton, la commande, le raccourci | Aucun des trois | P1 | `tests/transverse/assistant.spec.ts` |
| TRV-40 | Écran « Accès refusé » (un test par entrée de menu, sauf « Boîte de tâches », jamais refusée) | Compte neuf sans le menu visé | Ouvrir l’entrée par son URL | « Accès refusé », aucun appel de la page | P1 | `tests/transverse/acces-refuse.spec.ts` |
| TRV-41 | Entrée ouverte avec le droit | Compte neuf avec le menu | Ouvrir l’entrée | La page charge, pas de refus | P1 | `tests/transverse/acces-refuse.spec.ts` |
| TRV-42 | Fiche non bloquée par la garde du menu | Courrier créé ; compte sans le menu | Ouvrir `/courriers/suivi/{id}` | La page lit la fiche, l’API reste seule juge | P2 | `tests/transverse/acces-refuse.spec.ts` |
| TRV-43 | « Boîte de tâches » pour tout profil | Compte neuf sans le menu visé | Ouvrir l’entrée depuis le rail | Écran ouvert sans refus | P2 | `tests/transverse/acces-refuse.spec.ts` |
| TRV-44 | Arrivée après connexion sans tableau de bord | Compte neuf avec la seule recherche | Se connecter | La racine mène à `/search` | P1 | `tests/transverse/acces-refuse.spec.ts` |
| TRV-45 | Un seul fil d’Ariane quand la page répète la barre | Administrateur | Ouvrir l’écran à 1280 px puis à 390 px | Fil de page masqué, puis revenu ; fil de la barre lisible au survol | P2 | `tests/transverse/composants-communs.spec.ts` |
