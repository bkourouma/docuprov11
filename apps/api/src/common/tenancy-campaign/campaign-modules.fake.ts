// Classement VERSIONNÉ des modules de `apps/api/src/modules` pour la campagne d'étanchéité.
// Chaque dossier de module doit figurer ici avec un état explicite ; `coverage.spec.ts` échoue
// sinon. Pour ajouter un module : créer le dossier, puis le classer ici dans le même changement.
//
//   covered   : couvert par un ou plusieurs fichiers `*.campaign.spec.ts` (existence vérifiée).
//   excluded  : hors campagne, avec la justification (et le test qui le couvre ailleurs).
//   assigned  : attribué à un autre lot de la campagne (H5-B ou H5-C) ; ne fait pas échouer,
//               mais est compté et affiché par `coverage.spec.ts`.

export const CAMPAIGN_MODULES_VERSION = 1;

export type ModuleState =
  | { state: 'covered'; specs: string[] }
  | { state: 'excluded'; reason: string }
  | { state: 'assigned'; to: 'H5-B' | 'H5-C' };


export const CAMPAIGN_MODULES: Record<string, ModuleState> = {
  // --- Groupe 1 (H5-A) ---------------------------------------------------------------------
  documents: { state: 'covered', specs: ['documents.campaign.spec.ts'] },
  'doc-versions': { state: 'covered', specs: ['doc-versions.campaign.spec.ts'] },
  archives: { state: 'covered', specs: ['archives.campaign.spec.ts'] },
  referentials: { state: 'covered', specs: ['referentials.campaign.spec.ts'] },
  intercalaires: { state: 'covered', specs: ['intercalaires.campaign.spec.ts'] },
  search: { state: 'covered', specs: ['semantic-search.campaign.spec.ts', 'documents.campaign.spec.ts'] },
  'semantic-search': { state: 'covered', specs: ['semantic-search.campaign.spec.ts'] },
  audit: { state: 'covered', specs: ['audit.campaign.spec.ts'] },
  parametres: { state: 'covered', specs: ['parametres.campaign.spec.ts'] },

  // --- Hors campagne, justifié -------------------------------------------------------------
  auth: {
    state: 'excluded',
    reason: "Authentification et sessions : couvert par ses propres tests d'intégration (auth.integration.spec.ts) ; exercé ici comme socle (jetons, gardes).",
  },
  prisma: { state: 'excluded', reason: "Infrastructure d'accès aux données (PrismaService) ; son extension de cloisonnement (client étendu) est testée dans apps/api/src/common/tenant/." },
  queue: { state: 'covered', specs: ['acquisition.campaign.spec.ts', 'ai.campaign.spec.ts'] },

  // --- Groupes 2 (H5-B) et 3 (H5-C) ---------------------------------------------
  'access-inquiries': { state: 'covered', specs: ['access-inquiries.campaign.spec.ts'] },
  'account': { state: 'covered', specs: ['account.campaign.spec.ts'] },
  'invitations': { state: 'covered', specs: ['invitations.campaign.spec.ts'] },
  'roles': { state: 'covered', specs: ['roles.campaign.spec.ts'] },
  'tenants': { state: 'covered', specs: ['tenants.campaign.spec.ts'] },
  'users': { state: 'covered', specs: ['users.campaign.spec.ts'] },
  'platform': { state: 'covered', specs: ['platform.campaign.spec.ts'] },
  'tenant-ai': { state: 'covered', specs: ['tenant-ai.campaign.spec.ts'] },
  'governance': { state: 'covered', specs: ['governance.campaign.spec.ts'] },
  'notifications': { state: 'covered', specs: ['notifications.campaign.spec.ts'] },
  'scan-agent-keys': { state: 'covered', specs: ['scan-agent-keys.campaign.spec.ts'] },
  'acquisition': { state: 'covered', specs: ['acquisition.campaign.spec.ts'] },
  'ai': { state: 'covered', specs: ['ai.campaign.spec.ts'] },
  'analytics': { state: 'covered', specs: ['analytics.campaign.spec.ts'] },
  'assistant': { state: 'covered', specs: ['assistant.campaign.spec.ts'] },
  'collab': { state: 'covered', specs: ['collab.campaign.spec.ts'] },
  'connector-roots': { state: 'covered', specs: ['connectors.campaign.spec.ts'] },
  'connectors': { state: 'covered', specs: ['connectors.campaign.spec.ts'] },
  'courriers': { state: 'covered', specs: ['courriers.campaign.spec.ts'] },
  'drafting': { state: 'covered', specs: ['ai.campaign.spec.ts'] },
  'spaces': { state: 'covered', specs: ['spaces.campaign.spec.ts'] },
  'workflows': { state: 'covered', specs: ['workflows.campaign.spec.ts'] },
  'workflow-agent-catalog': { state: 'covered', specs: ['workflows.campaign.spec.ts'] },
  'workflow-agents': { state: 'covered', specs: ['workflows.campaign.spec.ts'] },
  'workflow-authoring': { state: 'covered', specs: ['workflows.campaign.spec.ts'] },
  'workflow-triggers': { state: 'covered', specs: ['workflows.campaign.spec.ts'] },
};
