/**
 * Table de TOUTES les routes `page.tsx` de apps/web/app : source des balayages `TRV-01` à `TRV-06`.
 * `TRV-07` échoue si une page manque ici ou si la table cite une route qui n'existe pas.
 */
import {
  creerConnecteur,
  creerCourrier,
  creerDefinition,
  creerDocument,
  creerEspace,
  creerInstance,
  creerPublication,
  type Fournitures,
} from './donnees';

export type Contexte = 'admin' | 'exploitant' | 'anonyme';

export interface RouteE2E {
  /** Chemin modèle, avec les segments dynamiques entre crochets. */
  chemin: string;
  /** Défaut : `admin` (administrateur du premier espace). */
  contexte?: Contexte;
  /** URL concrète d'une route dynamique, les données étant créées par l'API. Défaut : `chemin`. */
  url?: (f: Fournitures) => Promise<string>;
  /** Chemin d'arrivée attendu quand la page redirige. */
  arrivee?: string;
  /** Problèmes voulus de cet écran (voir `InspectOptions.ignorer`). */
  ignorer?: RegExp[];
  /** Zones où axe ne peut pas entrer. */
  horsAxe?: string[];
}

export const ROUTES: RouteE2E[] = [
  { chemin: '/', arrivee: '/dashboards' },
  { chemin: '/acquisition' },
  // /admin : redirection.
  { chemin: '/admin', arrivee: '/admin/classification-plans' },
  { chemin: '/admin/archives/cycles-de-vie' },
  { chemin: '/admin/archives/elements-listes' },
  { chemin: '/admin/archives/metadonnees' },
  { chemin: '/admin/archives/metadonnees-types' },
  { chemin: '/admin/archives/modes-destruction' },
  { chemin: '/admin/archives/motifs-pret' },
  { chemin: '/admin/archives/parametrage-types' },
  { chemin: '/admin/archives/sorts-finaux' },
  { chemin: '/admin/classification-plans' },
  // Natures, objets, confidentialités, géolocalisation : écrans masqués du menu, ouverts par l'URL.
  { chemin: '/admin/courriers/confidentialites' },
  { chemin: '/admin/courriers/entites-externes' },
  { chemin: '/admin/courriers/natures' },
  { chemin: '/admin/courriers/objets' },
  { chemin: '/admin/courriers/organigrammes' },
  { chemin: '/admin/courriers/role-organigramme' },
  { chemin: '/admin/courriers/types-depart' },
  { chemin: '/admin/courriers/types-entites-externes' },
  { chemin: '/admin/courriers/types-imputation' },
  { chemin: '/admin/document-types' },
  { chemin: '/admin/dossiers' },
  { chemin: '/admin/geolocalisation' },
  { chemin: '/admin/organisation' },
  { chemin: '/admin/organisation/cles-agent' },
  { chemin: '/admin/organisation/ia' },
  {
    chemin: '/admin/parametres/email',
    // L'aperçu est un cadre isolé sans script : l'outillage de test ne peut pas y entrer, et le
    // message du navigateur vient de cette tentative.
    ignorer: [/Blocked script execution in 'about:srcdoc'/],
    horsAxe: ['iframe'],
  },
  { chemin: '/admin/roles' },
  { chemin: '/admin/securite/confidentialite-utilisateurs' },
  { chemin: '/admin/securite/confidentialites' },
  { chemin: '/admin/securite/type-par-profil' },
  { chemin: '/admin/securite/type-par-utilisateur' },
  { chemin: '/admin/users' },
  { chemin: '/archives/communiquer' },
  { chemin: '/archives/documents-communiques' },
  { chemin: '/archives/documents-epures' },
  { chemin: '/archives/dua-expirees' },
  { chemin: '/archives/historique-communications' },
  { chemin: '/archives/integrite' },
  { chemin: '/archives/mes-documents-communiques' },
  { chemin: '/connecteurs' },
  { chemin: '/connecteurs/[connectorId]', url: async (f) => `/connecteurs/${await creerConnecteur(f)}` },
  // Sans paramètre de retour, l'écran dit la demande invalide, sans appel.
  { chemin: '/connecteurs/oauth/callback' },
  { chemin: '/courriers/controle' },
  { chemin: '/courriers/controle/[mailId]', url: async (f) => `/courriers/controle/${await creerCourrier(f)}` },
  { chemin: '/courriers/depart' },
  { chemin: '/courriers/documents-scannes' },
  { chemin: '/courriers/enregistrement' },
  { chemin: '/courriers/integration-decharge' },
  { chemin: '/courriers/parapheur' },
  { chemin: '/courriers/parapheur/[mailId]', url: async (f) => `/courriers/parapheur/${await creerCourrier(f)}` },
  { chemin: '/courriers/recherche' },
  { chemin: '/courriers/recherche/[mailId]', url: async (f) => `/courriers/recherche/${await creerCourrier(f)}` },
  { chemin: '/courriers/suivi' },
  { chemin: '/courriers/suivi/[mailId]', url: async (f) => `/courriers/suivi/${await creerCourrier(f)}` },
  { chemin: '/courriers/tableau-de-bord' },
  { chemin: '/courriers/validation' },
  { chemin: '/dashboards' },
  // Galerie du design system.
  { chemin: '/design' },
  { chemin: '/documents/[documentId]', url: async (f) => `/documents/${await creerDocument(f)}` },
  { chemin: '/editeur/[documentId]', url: async (f) => `/editeur/${await creerDocument(f)}` },
  { chemin: '/editeur/nouveau' },
  { chemin: '/espaces' },
  { chemin: '/espaces/[spaceId]', url: async (f) => `/espaces/${await creerEspace(f)}` },
  { chemin: '/espaces/publie/[slug]', url: async (f) => `/espaces/publie/${await creerPublication(f)}` },
  { chemin: '/gouvernance' },
  { chemin: '/intercalaires' },
  { chemin: '/profil' },
  { chemin: '/recherche-ia' },
  { chemin: '/search' },
  { chemin: '/workflows', arrivee: '/workflows/boite' },
  { chemin: '/workflows/administration' },
  { chemin: '/workflows/administration/plafonds' },
  { chemin: '/workflows/boite' },
  { chemin: '/workflows/conception' },
  { chemin: '/workflows/conception/[definitionId]', url: async (f) => `/workflows/conception/${await creerDefinition(f)}` },
  { chemin: '/workflows/conception/[definitionId]/evaluation', url: async (f) => `/workflows/conception/${await creerDefinition(f)}/evaluation` },
  { chemin: '/workflows/conception/[definitionId]/outils', url: async (f) => `/workflows/conception/${await creerDefinition(f)}/outils` },
  { chemin: '/workflows/instances' },
  { chemin: '/workflows/instances/[instanceId]', url: async (f) => `/workflows/instances/${await creerInstance(f)}` },
  { chemin: '/workflows/lancer' },
  // Console exploitant.
  { chemin: '/platform', contexte: 'exploitant', arrivee: '/platform/tenants' },
  { chemin: '/platform/audit', contexte: 'exploitant' },
  { chemin: '/platform/connector-roots', contexte: 'exploitant' },
  { chemin: '/platform/operators', contexte: 'exploitant' },
  { chemin: '/platform/tenants', contexte: 'exploitant' },
  { chemin: '/platform/tenants/[tenantId]', contexte: 'exploitant', url: (f) => Promise.resolve(`/platform/tenants/${f.secondTenant.tenantId}`) },
  { chemin: '/platform/tenants/[tenantId]/ai', contexte: 'exploitant', url: (f) => Promise.resolve(`/platform/tenants/${f.secondTenant.tenantId}/ai`) },
  { chemin: '/platform/tenants/nouveau', contexte: 'exploitant' },
  // Écrans publics, sans jeton dans le lien : l'écran dit le lien inutilisable, sans appel.
  { chemin: '/accept-invitation', contexte: 'anonyme' },
  { chemin: '/confirm-email', contexte: 'anonyme' },
  { chemin: '/login', contexte: 'anonyme' },
  { chemin: '/reset-password', contexte: 'anonyme' },
];
