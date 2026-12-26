/**
 * Configuration de navigation centrale — partagée par la barre latérale, le
 * drawer mobile et la palette de commandes. Source unique pour rester cohérent.
 */
import type { IconName } from '../theme/icons';
import { getTranslator } from '../i18n/translate';
import type { TFunction } from '../i18n/types';
import type { Me } from '../lib/auth';
import { localizeKeywords } from './command-search';

export interface NavItem {
  key: string; // route
  label: string;
  icon: IconName;
  keywords?: string[]; // synonymes pour la recherche dans la palette
  /**
   * Permissions ALTERNATIVES ouvrant la même entrée (§09) : une permission de périmètre restreint
   * n'est pas une route à part, elle donne accès au même écran avec moins de données. L'entrée est
   * donc visible si l'utilisateur détient `key` OU l'une de ces clés.
   */
  altKeys?: string[];
  /**
   * Écran d'administration du tenant : visible pour un administrateur (`me.isAdmin`) même si sa clé
   * n'est pas dans le catalogue de menus des rôles ; l'API le garde par son contrôle d'administrateur.
   */
  adminOnly?: boolean;
  /**
   * Écran ouvert à tout utilisateur connecté qui a un profil (rôle) ou qui est administrateur,
   * même sans permission de menu pour cette entrée.
   */
  allProfiles?: boolean;
}

export interface NavSection {
  label: string;
  /**
   * Icône de la section. Indispensable au mode replié de la barre latérale : sans icône, AntD
   * n'a rien à afficher à la place du libellé et laisse le titre déborder du rail de 76 px.
   */
  icon: IconName;
  items: NavItem[];
}

/**
 * Navigation SOURCE : libellés et mots-clés français (les clés du dictionnaire « shell »). Les
 * écrans passent par `getNav(t)` / `getModules(t)` pour la version dans la langue courante ;
 * `NAV`, `NAV_FLAT` et `MODULES` restent la version française (tests, fichiers non traduits).
 */
const NAV_SOURCE: NavSection[] = [
  {
    label: 'Docu-Archives',
    icon: 'archive',
    items: [
      {
        key: '/dashboards',
        label: 'Tableaux de bord',
        icon: 'dashboard',
        keywords: ['statistiques', 'kpi', 'graphiques', 'indicateurs', 'pilotage'],
      },
      {
        key: '/acquisition',
        label: 'Acquisition par lot',
        icon: 'acquisition',
        keywords: ['lot', 'scan', 'P2', 'OCR'],
      },
      {
        key: '/search',
        label: 'Recherche',
        icon: 'search',
        keywords: ['rechercher', 'export', 'P3'],
      },
      {
        key: '/espaces',
        label: 'Espaces',
        icon: 'dossier',
        keywords: ['espace', 'partage', 'collaboration', 'publication', 'membres', 'ged'],
      },
      {
        key: '/recherche-ia',
        label: 'Recherche IA',
        icon: 'sparkle',
        keywords: ['question', 'réponse', 'sémantique', 'ia', 'assistant', 'intelligence artificielle'],
      },
      // Lot 5 : gouvernance (doublons, données personnelles, sensibilité).
      {
        key: '/gouvernance',
        label: 'Gouvernance',
        icon: 'roles',
        keywords: ['doublon', 'données personnelles', 'rgpd', 'sensibilité', 'confidentialité', 'nettoyage', 'ia'],
      },
      {
        key: '/archives/integrite',
        label: 'Intégrité du fonds',
        icon: 'lock',
        keywords: ['intégrité', 'empreinte', 'sha-256', 'cachet', 'scellement', 'contrôle', 'coffre'],
      },
      // Cycle de vie documentaire et communication de documents (portage Docu-Archives).
      {
        key: '/archives/dua-expirees',
        label: 'DUA expirés',
        icon: 'alert',
        keywords: ['dua', 'échéance', 'conservation', 'épuration', 'cycle de vie'],
      },
      {
        key: '/archives/documents-epures',
        label: 'Documents épurés',
        icon: 'delete',
        keywords: ['épuré', 'purge', 'supprimé', 'dua'],
      },
      {
        key: '/archives/communiquer',
        label: 'Communiquer un document',
        icon: 'send',
        keywords: ['prêt', 'communication', 'sortie', 'emprunt'],
      },
      {
        key: '/archives/documents-communiques',
        label: 'Documents communiqués',
        icon: 'view',
        keywords: ['prêt', 'en cours', 'retour', 'sortis'],
      },
      {
        key: '/archives/mes-documents-communiques',
        label: 'Mes documents communiqués',
        icon: 'users',
        keywords: ['mes prêts', 'emprunt', 'retour'],
      },
      {
        key: '/archives/historique-communications',
        label: 'Historique des communications',
        icon: 'pending',
        keywords: ['historique', 'prêts rendus', 'retours'],
      },
    ],
  },
  // Docu-Flow (lot W4). Les clés de menu SONT les routes ET les permissions du catalogue des rôles
  // (apps/api/src/modules/roles/menu-catalog.ts, section « Docu-Flow »). La boîte de tâches et le suivi n'ont
  // pas de menu propre : ils s'ouvrent dès que l'utilisateur détient l'un des menus Docu-Flow (altKeys).
  {
    label: 'Docu-Flow',
    icon: 'organigramme',
    items: [
      {
        key: '/workflows/boite',
        label: 'Boîte de tâches',
        icon: 'validated',
        keywords: ['workflow', 'tâche', 'validation', 'à faire', 'agent', 'docu-flow'],
        altKeys: ['/workflows/lancer', '/workflows/conception', '/workflows/administration'],
        allProfiles: true,
      },
      {
        key: '/workflows/instances',
        label: 'Suivi des workflows',
        icon: 'pending',
        keywords: ['workflow', 'instance', 'suivi', 'journal', 'docu-flow'],
        altKeys: ['/workflows/lancer', '/workflows/administration'],
      },
      {
        key: '/workflows/lancer',
        label: 'Lancer un workflow',
        icon: 'send',
        keywords: ['workflow', 'démarrer', 'lancement', 'docu-flow'],
      },
      {
        key: '/workflows/conception',
        label: 'Conception des workflows',
        icon: 'tune',
        keywords: ['workflow', 'éditeur', 'graphe', 'définition', 'publier', 'docu-flow'],
      },
      {
        key: '/workflows/administration',
        label: 'Administration des workflows',
        icon: 'admin',
        keywords: ['workflow', 'toutes les instances', 'annuler', 'suspendre', 'docu-flow'],
      },
      // Sans menu propre dans le catalogue des rôles : visible exactement quand l'utilisateur détient le menu
      // « administration » (le filtre accepte altKeys), qui est celui qu'exigent les routes de budget de l'API.
      {
        key: '/workflows/administration/plafonds',
        label: 'Plafonds et arrêt d’urgence',
        icon: 'alert',
        keywords: ['workflow', 'agent', 'plafond', 'budget', 'coût', 'arrêt d’urgence', 'stop', 'docu-flow'],
        altKeys: ['/workflows/administration'],
      },
    ],
  },
  {
    label: 'Docu-Courriers',
    icon: 'mail',
    items: [
      {
        key: '/courriers/tableau-de-bord',
        label: 'Tableau de bord',
        icon: 'analytics',
        keywords: ['statistiques', 'kpi', 'indicateurs', 'pilotage', 'retards', 'courrier'],
      },
      {
        key: '/courriers/enregistrement',
        label: 'Enregistrement',
        icon: 'add',
        keywords: ['courrier', 'arrivée', 'bureau ordre'],
      },
      {
        key: '/courriers/controle',
        label: 'Courriers arrivés',
        icon: 'mail',
        keywords: ['contrôle', 'arrivée'],
      },
      {
        key: '/courriers/documents-scannes',
        label: 'Documents scannés',
        icon: 'scan',
        keywords: ['scan', 'numérisé'],
      },
      {
        key: '/courriers/parapheur',
        label: 'Courriers Imputés',
        icon: 'validated',
        keywords: ['imputation', 'parapheur'],
      },
      {
        key: '/courriers/suivi',
        label: 'Suivi des courriers',
        icon: 'pending',
        keywords: ['suivi', 'échéance', 'relance'],
        altKeys: ['/courriers/suivi-dc'],
      },
      {
        key: '/courriers/validation',
        label: 'Validation',
        icon: 'check',
        keywords: ['validation', 'direction'],
      },
      {
        key: '/courriers/recherche',
        label: 'Recherche courrier',
        icon: 'search',
        keywords: ['recherche', 'courrier'],
      },
      {
        key: '/courriers/depart',
        label: 'Courrier de départ',
        icon: 'send',
        keywords: ['départ', 'sortant', 'réponse'],
      },
      {
        key: '/courriers/integration-decharge',
        label: 'Intégration décharge',
        icon: 'archive',
        keywords: ['décharge', 'signée'],
      },
    ],
  },
  {
    label: 'Paramétrage Archives',
    icon: 'settings',
    items: [
      // « Géolocalisation » et « Catégories de dossier » sont volontairement absents : écrans
      // masqués (cf. HIDDEN_MENU_KEYS dans apps/api/src/modules/roles/menu-catalog.ts). Les
      // routes existent toujours et restent atteignables par URL directe.
      // Ordre voulu : le TYPE d'abord, parce que c'est lui qui commande le reste — il porte le
      // rangement par défaut (dossier + plan), la règle de cycle de vie et les métadonnées à
      // saisir. On paramètre un type, puis on va voir où il range.
      {
        key: '/admin/document-types',
        label: 'Types de document',
        icon: 'documentType',
        keywords: ['type'],
      },
      {
        key: '/admin/classification-plans',
        label: 'Plan de classement',
        icon: 'classification',
        keywords: ['plan', 'cote'],
      },
      { key: '/admin/dossiers', label: 'Dossiers', icon: 'dossier', keywords: ['chemise'] },
      {
        key: '/intercalaires',
        label: 'Intercalaires',
        icon: 'intercalaires',
        keywords: ['QR', 'P1', 'feuilles'],
      },
      // Paramétrage du cycle de vie et des métadonnées (portage Docu-Archives). « Gestion des
      // dossiers » n'y figure pas : c'est l'entrée « Dossiers » ci-dessus.
      {
        key: '/admin/archives/parametrage-types',
        label: 'Paramétrage des types',
        icon: 'settings',
        keywords: ['défaut', 'ocr', 'cryptage', 'scanner', 'routine', 'compression'],
      },
      {
        key: '/admin/archives/cycles-de-vie',
        label: 'Cycles de vie',
        icon: 'refresh',
        keywords: ['dua', 'conservation', 'conformité', 'durée', 'échéance'],
      },
      {
        key: '/admin/archives/modes-destruction',
        label: 'Modes de destruction',
        icon: 'delete',
        keywords: ['destruction', 'broyage', 'effacement'],
      },
      {
        key: '/admin/archives/sorts-finaux',
        label: 'Sorts finaux',
        icon: 'archive',
        keywords: ['sort final', 'conservation définitive', 'versement'],
      },
      {
        key: '/admin/archives/motifs-pret',
        label: 'Motifs de prêt',
        icon: 'send',
        keywords: ['prêt', 'communication', 'consultation', 'litige'],
      },
      {
        key: '/admin/archives/metadonnees',
        label: 'Métadonnées',
        icon: 'document',
        keywords: ['champ', 'indexation', 'métadonnée'],
      },
      {
        key: '/admin/archives/metadonnees-types',
        label: 'Métadonnées par type',
        icon: 'classification',
        keywords: ['association', 'métadonnée', 'type de document'],
      },
      {
        key: '/admin/archives/elements-listes',
        label: 'Éléments des listes',
        icon: 'menu',
        keywords: ['liste', 'valeurs', 'options', 'métadonnée'],
      },
    ],
  },
  {
    label: 'Paramétrage Courrier',
    icon: 'tune',
    items: [
      {
        key: '/admin/courriers/organigrammes',
        label: 'Organigrammes',
        icon: 'organigramme',
        keywords: ['organigramme', 'service', 'direction'],
      },
      {
        key: '/admin/courriers/role-organigramme',
        label: 'Rôles ↔ organigramme',
        icon: 'roles',
        keywords: ['rôle', 'organigramme'],
      },
      {
        key: '/admin/courriers/types-entites-externes',
        label: "Types d'entité externe",
        icon: 'documentType',
        keywords: ['catégorie', 'correspondant'],
      },
      {
        key: '/admin/courriers/entites-externes',
        label: 'Entités externes',
        icon: 'users',
        keywords: ['correspondant', 'expéditeur'],
      },
      {
        key: '/admin/courriers/types-imputation',
        label: "Types d'imputation",
        icon: 'documentType',
      },
      { key: '/admin/courriers/types-depart', label: 'Types de courrier départ', icon: 'send' },
      // « Natures de courrier », « Objets de courrier » et « Confidentialités » sont volontairement
      // absents : écrans masqués (cf. HIDDEN_MENU_KEYS dans
      // apps/api/src/modules/roles/menu-catalog.ts). Les routes existent toujours et restent
      // atteignables par URL directe.
    ],
  },
  {
    label: 'Sécurité Documentaire',
    icon: 'roles',
    items: [
      // « Demandes d'accès document » et « Sécurité par classification » sont volontairement
      // absents : écrans retirés (2026-08-04). Les endpoints API et la table
      // `document_access_inquiry` restent en place, réactivables sans migration.
      {
        key: '/admin/securite/type-par-utilisateur',
        label: 'Sécurité type document par utilisateur',
        icon: 'users',
        keywords: ['droit', 'permission', 'type de document'],
      },
      {
        // Clé inchangée : c'est la route de la page ET la valeur stockée en base
        // (`role_menu_permission.menu_key`). Seul l'écran a changé d'axe (profil → rôle).
        key: '/admin/securite/type-par-profil',
        label: 'Sécurité type document par rôle',
        icon: 'roles',
        // « profil » reste un mot-clé : la route et l'ancien vocabulaire survivent
        // en base, un administrateur cherchera encore l'écran sous ce nom.
        keywords: ['droit', 'permission', 'rôle', 'role', 'profil'],
      },
      {
        key: '/admin/securite/confidentialite-utilisateurs',
        label: 'Confidentialité des utilisateurs',
        icon: 'lock',
        keywords: ['habilitation', 'niveau', 'utilisateur'],
      },
      {
        key: '/admin/securite/confidentialites',
        label: 'Confidentialités',
        icon: 'lock',
        keywords: ['niveau', 'référentiel'],
      },
    ],
  },
  {
    label: 'Administration',
    icon: 'admin',
    items: [
      { key: '/admin/users', label: 'Utilisateurs', icon: 'users', keywords: ['comptes', 'admin'] },
      {
        key: '/admin/roles',
        label: 'Rôles',
        icon: 'roles',
        keywords: ['rôle', 'permissions', 'accès', 'menus'],
      },
      {
        key: '/admin/parametres/email',
        label: 'Paramétrage e-mail',
        icon: 'mail',
        keywords: ['e-mail', 'email', 'notification', 'logo', 'gabarit', 'marque', 'identité'],
      },
      {
        key: '/connecteurs',
        label: 'Connecteurs',
        icon: 'download',
        keywords: ['source', 'import', 'synchronisation', 'messagerie', 'dossier partagé', 'ged'],
      },
      // Administration de l'organisation par son administrateur : l'API garde ces écrans par son contrôle d'administrateur.
      {
        key: '/admin/organisation',
        label: 'Organisation',
        icon: 'organigramme',
        keywords: ['profil', 'identité', 'coordonnées', 'contact'],
        adminOnly: true,
      },
      {
        key: '/admin/organisation/cles-agent',
        label: 'Clés d’agent de numérisation',
        icon: 'scan',
        keywords: ['agent', 'scan', 'scanner', 'clé', 'numérisation', 'renouveler', 'révoquer'],
        adminOnly: true,
      },
      {
        key: '/admin/organisation/ia',
        label: 'Réglages IA',
        icon: 'sparkle',
        keywords: ['ia', 'intelligence artificielle', 'masquage', 'mode'],
        adminOnly: true,
      },
    ],
  },
];

/**
 * Modules du rail de navigation (design « Registre »).
 *
 * Le rail ne porte que quatre modules ; le panneau liste les écrans du module courant,
 * regroupés par GESTE (Traiter, Suivre, Expédier…) plutôt qu'à plat. `NAV` reste la source
 * unique des écrans — libellé, icône, mots-clés, permissions : un module ne fait que RANGER
 * des écrans existants, il n'en déclare aucun, et ne touche ni aux routes ni aux droits.
 * `nav.test.ts` vérifie que chaque écran de `NAV` est rangé une fois et une seule.
 */
export interface NavGroup {
  label: string;
  items: NavItem[];
}

export interface NavModule {
  id: string;
  /** Libellé court, sous l'icône du rail. */
  short: string;
  /** Libellé complet : fil d'Ariane, info-bulle, lecteurs d'écran. */
  label: string;
  icon: IconName;
  groups: NavGroup[];
}

/** Définition d'un groupe de module : des écrans désignés par leur route, ou une section de `NAV` reprise telle quelle. */
type GroupSource = { label: string; keys: string[] } | { section: string };

interface ModuleSource {
  id: string;
  short: string;
  label: string;
  icon: IconName;
  groups: GroupSource[];
}

const MODULE_SOURCE: ModuleSource[] = [
  {
    id: 'archives',
    short: 'Archives',
    label: 'Docu-Archives',
    icon: 'archive',
    groups: [
      { label: 'Consulter', keys: ['/dashboards', '/search', '/recherche-ia', '/espaces'] },
      { label: 'Verser', keys: ['/acquisition'] },
      {
        label: 'Contrôler',
        keys: [
          '/gouvernance',
          '/archives/integrite',
          '/archives/dua-expirees',
          '/archives/documents-epures',
        ],
      },
      {
        label: 'Communiquer',
        keys: [
          '/archives/communiquer',
          '/archives/documents-communiques',
          '/archives/mes-documents-communiques',
          '/archives/historique-communications',
        ],
      },
    ],
  },
  {
    id: 'flow',
    short: 'Flow',
    label: 'Docu-Flow',
    icon: 'organigramme',
    groups: [
      { label: 'Traiter', keys: ['/workflows/boite', '/workflows/lancer'] },
      { label: 'Suivre', keys: ['/workflows/instances'] },
      { label: 'Concevoir', keys: ['/workflows/conception'] },
      {
        label: 'Administrer',
        keys: ['/workflows/administration', '/workflows/administration/plafonds'],
      },
    ],
  },
  {
    id: 'courriers',
    short: 'Courriers',
    label: 'Docu-Courriers',
    icon: 'mail',
    groups: [
      {
        label: 'Traiter',
        keys: [
          '/courriers/enregistrement',
          '/courriers/controle',
          '/courriers/documents-scannes',
          '/courriers/parapheur',
          '/courriers/validation',
        ],
      },
      {
        label: 'Suivre',
        keys: ['/courriers/suivi', '/courriers/tableau-de-bord', '/courriers/recherche'],
      },
      { label: 'Expédier', keys: ['/courriers/depart', '/courriers/integration-decharge'] },
    ],
  },
  {
    id: 'reglages',
    short: 'Réglages',
    label: 'Réglages',
    icon: 'settings',
    groups: [
      { section: 'Paramétrage Archives' },
      { section: 'Paramétrage Courrier' },
      { section: 'Sécurité Documentaire' },
      { section: 'Administration' },
    ],
  },
];

/** Navigation d'une langue : sections, écrans à plat et modules, tous bâtis sur les MÊMES objets d'écran. */
export interface NavModel {
  nav: NavSection[];
  navFlat: NavItem[];
  modules: NavModule[];
}

/** Traducteur français : `useT()` hors fournisseur et les tests le rendent identique. */
const FR_T: TFunction = getTranslator('fr').t;

/** Écran traduit : libellé, mots-clés français ET de la langue courante, libellé français en mot-clé. */
function localizeItem(item: NavItem, t: TFunction): NavItem {
  const keywords = localizeKeywords(t, item.keywords ?? [], item.label);
  return {
    ...item,
    label: t(item.label),
    keywords: item.keywords || keywords.length > 0 ? keywords : undefined,
  };
}

function buildNavModel(t: TFunction): NavModel {
  const sectionByFr = new Map<string, NavSection>();
  const nav = NAV_SOURCE.map((s) => {
    const section: NavSection = { ...s, label: t(s.label), items: s.items.map((i) => localizeItem(i, t)) };
    sectionByFr.set(s.label, section);
    return section;
  });
  const navFlat = nav.flatMap((s) => s.items);
  const byKey = new Map(navFlat.map((i) => [i.key, i]));

  const modules = MODULE_SOURCE.map<NavModule>((m) => ({
    id: m.id,
    short: t(m.short),
    label: t(m.label),
    icon: m.icon,
    groups: m.groups.map<NavGroup>((g) => {
      if ('section' in g) {
        const section = sectionByFr.get(g.section);
        if (!section) throw new Error(`nav : section inconnue « ${g.section} »`);
        return { label: section.label, items: section.items };
      }
      return {
        label: t(g.label),
        items: g.keys.map((k) => {
          const item = byKey.get(k);
          if (!item) throw new Error(`nav : écran inconnu « ${k} »`);
          return item;
        }),
      };
    }),
  }));
  return { nav, navFlat, modules };
}

const models = new WeakMap<TFunction, NavModel>();

/** Navigation dans la langue de `t` (français par défaut). Mémorisée par traducteur. */
export function getNavModel(t: TFunction = FR_T): NavModel {
  let model = models.get(t);
  if (!model) {
    model = buildNavModel(t);
    models.set(t, model);
  }
  return model;
}

/** Sections du menu dans la langue de `t` : `getNav(useT().t)`. */
export function getNav(t: TFunction = FR_T): NavSection[] {
  return getNavModel(t).nav;
}

/** Tous les écrans à plat dans la langue de `t`. */
export function getNavFlat(t: TFunction = FR_T): NavItem[] {
  return getNavModel(t).navFlat;
}

/** Modules du rail (et leurs gestes) dans la langue de `t`. */
export function getModules(t: TFunction = FR_T): NavModule[] {
  return getNavModel(t).modules;
}

/** Version française de la navigation (compatibilité : fichiers et tests qui lisent les libellés français). */
export const NAV: NavSection[] = getNav(FR_T);

/** Tous les items à plat (palette de commandes, résolution de titre/fil d'Ariane), en français. */
export const NAV_FLAT: NavItem[] = getNavFlat(FR_T);

/** Ce que la règle de droit lit de l'identité (`/auth/me`). */
export type NavIdentity = Pick<Me, 'isAdmin' | 'menuKeys' | 'role'>;

/**
 * Règle de droit UNIQUE d'une entrée de navigation (menu, palette, garde de page). Sans identité ou
 * sans `menuKeys` (backend pas à jour), rien n'est filtré. L'API reste seule juge des données.
 */
export function isNavItemAllowed(item: NavItem, me: NavIdentity | null | undefined): boolean {
  if (!me?.menuKeys) return true;
  if (item.adminOnly === true && me.isAdmin) return true;
  if (item.allProfiles === true && (me.role || me.isAdmin)) return true;
  const keys = me.menuKeys;
  return keys.includes(item.key) || (item.altKeys?.some((k) => keys.includes(k)) ?? false);
}

/** Routes des écrans ouverts à l'utilisateur (palette de commandes) ; `null` : aucun filtrage. */
export function allowedNavKeys(me: NavIdentity | null | undefined): string[] | null {
  if (!me?.menuKeys) return null;
  return NAV_FLAT.filter((i) => isNavItemAllowed(i, me)).map((i) => i.key);
}

/**
 * Écrans MASQUÉS : absents de la navigation mais porteurs d'une clé de menu au catalogue
 * (`HIDDEN_MENU_KEYS`, apps/api/src/modules/roles/menu-catalog.ts) ; ils se refusent comme les autres.
 */
export const HIDDEN_ROUTE_KEYS: string[] = [
  '/admin/courriers/natures',
  '/admin/courriers/objets',
  '/admin/courriers/confidentialites',
  '/admin/geolocalisation',
];

/**
 * La page demandée est-elle un écran de menu refusé à l'utilisateur ? Seule la route EXACTE d'une
 * entrée (ou d'un écran masqué) est jugée (barre oblique finale ignorée) : les fiches, « Mon profil »
 * et les autres écrans hors menu restent ouverts, l'API les garde. Un écran `allProfiles` n'est jamais
 * refusé ici : l'API ouvre sa boîte à tout compte, même sans rôle (tâche assignée ou déléguée).
 */
export function isRouteDenied(pathname: string, me: NavIdentity | null | undefined): boolean {
  const path = pathname.replace(/(?<=.)\/+$/, '');
  const item = NAV_FLAT.find((i) => i.key === path);
  if (item) return !item.allProfiles && !isNavItemAllowed(item, me);
  return HIDDEN_ROUTE_KEYS.includes(path) && !!me?.menuKeys && !me.menuKeys.includes(path);
}

/** Modules du rail, en français. */
export const MODULES: NavModule[] = getModules(FR_T);

export interface NavPlace {
  module: NavModule;
  group: NavGroup;
  item: NavItem;
}

/** Emplacement (module, geste) d'un écran de `NAV`, désigné par sa route. */
export function placeOf(key: string, t: TFunction = FR_T): NavPlace | undefined {
  for (const module of getModules(t)) {
    for (const group of module.groups) {
      const item = group.items.find((i) => i.key === key);
      if (item) return { module, group, item };
    }
  }
  return undefined;
}

/** Item actif pour un chemin donné (exact pour la racine, sinon préfixe). */
export function isActive(pathname: string, key: string): boolean {
  return key === '/' ? pathname === '/' : pathname.startsWith(key);
}

/**
 * Titre de barre supérieure des écrans qui n'ont PAS d'entrée de menu et pas de module
 * naturel (« Mon profil », ouvert depuis le menu utilisateur), désignés par leur route exacte.
 * Titres français = clés du dictionnaire ; `resolveBreadcrumb(path, t)` les traduit.
 */
export const OFF_MENU_TITLES: Record<string, string> = {
  '/profil': 'Mon profil',
};

/**
 * Écrans hors menu rattachés à un écran de menu : tout chemin qui commence par `prefix`
 * (au segment près) prend l'emplacement de l'écran `key` (une route de `NAV`). On ne
 * déclare ici que des écrans de `NAV` existants : aucun terme nouveau.
 * - fiche d'un document (`/documents/<id>`) et éditeur (`/editeur/...`) : on y arrive depuis
 *   la recherche, dont ils reprennent le fil d'Ariane ;
 * - `/workflows` redirige vers la boîte de tâches.
 */
export const OFF_MENU_ROUTES: { prefix: string; key: string }[] = [
  { prefix: '/documents', key: '/search' },
  { prefix: '/editeur', key: '/search' },
  { prefix: '/workflows', key: '/workflows/boite' },
];

/**
 * Écrans hors menu qui n'ont pas d'écran de `NAV` à qui s'identifier, mais dont le fil d'Ariane
 * nomme une section de paramétrage : leur module est « Réglages ». Sans cette règle, le rail
 * surlignait « Archives » (premier module) et le panneau montrait ses écrans. Ce sont les
 * écrans masqués du catalogue (`HIDDEN_MENU_KEYS`), atteignables par URL directe.
 */
export const OFF_MENU_MODULES: { prefix: string; moduleId: string }[] = [
  { prefix: '/admin/courriers/natures', moduleId: 'reglages' },
  { prefix: '/admin/courriers/objets', moduleId: 'reglages' },
  { prefix: '/admin/courriers/confidentialites', moduleId: 'reglages' },
  { prefix: '/admin/geolocalisation', moduleId: 'reglages' },
];

/** `pathname` est `prefix` ou un chemin dessous (borne au segment : `/doc` n'attrape pas `/documents`). */
function underPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/**
 * Termes du fil d'Ariane de la barre pour un chemin, dans l'ordre : `[module, geste, écran]`
 * pour un écran du menu (y compris ses routes filles, ex. `/courriers/suivi/42`) ou rattaché
 * par `OFF_MENU_ROUTES` (le préfixe le plus long l'emporte) ; `[titre]` pour un écran de
 * `OFF_MENU_TITLES` ; `[]` si la route est inconnue (l'appelant retombe alors sur le titre
 * de la page). Les termes sont dans la langue de `t` (français par défaut).
 */
export function resolveBreadcrumb(pathname: string, t: TFunction = FR_T): string[] {
  const labels = (p: NavPlace) => [p.module.label, p.group.label, p.item.label];
  const place = placeOfPath(pathname, t);
  if (place) return labels(place);

  const exact = Object.prototype.hasOwnProperty.call(OFF_MENU_TITLES, pathname)
    ? OFF_MENU_TITLES[pathname]
    : undefined;
  if (exact) return [t(exact)];

  const rule = [...OFF_MENU_ROUTES]
    .sort((a, b) => b.prefix.length - a.prefix.length)
    .find((r) => underPrefix(pathname, r.prefix));
  const ruled = rule ? placeOf(rule.key, t) : undefined;
  return ruled ? labels(ruled) : [];
}

/** Item de navigation correspondant le mieux au chemin courant. */
export function activeItem(pathname: string, t: TFunction = FR_T): NavItem | undefined {
  // Le plus spécifique d'abord (clé la plus longue) pour éviter que '/' gagne.
  return [...getNavFlat(t)]
    .sort((a, b) => b.key.length - a.key.length)
    .find((i) => isActive(pathname, i.key));
}

/** Emplacement (module, geste, écran) du chemin courant ; `undefined` hors menu (« Mon profil »). */
export function placeOfPath(pathname: string, t: TFunction = FR_T): NavPlace | undefined {
  const item = activeItem(pathname, t);
  return item ? placeOf(item.key, t) : undefined;
}

/**
 * Module du rail et du panneau pour un chemin : celui de son emplacement dans le menu
 * (`placeOfPath`), sinon celui que `OFF_MENU_MODULES` lui donne ; `undefined` si aucun.
 * Aucun menu n'est ajouté : seul le surlignage du rail et le panneau suivent.
 */
export function moduleOfPath(pathname: string, t: TFunction = FR_T): NavModule | undefined {
  const place = placeOfPath(pathname, t);
  if (place) return place.module;
  // Écran hors menu rattaché à un écran de menu (fiche d'un document, éditeur, workflows) : le
  // module du fil d'Ariane, comme `resolveBreadcrumb`.
  const attached = [...OFF_MENU_ROUTES]
    .sort((a, b) => b.prefix.length - a.prefix.length)
    .find((r) => underPrefix(pathname, r.prefix));
  const attachedPlace = attached ? placeOf(attached.key, t) : undefined;
  if (attachedPlace) return attachedPlace.module;
  const rule = OFF_MENU_MODULES.find((r) => underPrefix(pathname, r.prefix));
  return rule ? getModules(t).find((m) => m.id === rule.moduleId) : undefined;
}
