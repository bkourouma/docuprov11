// Classification des modèles Prisma pour le cloisonnement (FR-010, FR-022).
//
//  - « platform » : données de la plateforme (tenants, comptes, journal de l'exploitant) ;
//    accessibles UNIQUEMENT dans `runAsPlatform`, jamais filtrées ;
//  - « common »   : catalogues fixes livrés avec le produit ; lus partout, écrits seulement en
//    contexte plateforme ;
//  - « tenant »   : tout modèle qui porte un champ scalaire `tenantId` ; filtré sur le tenant courant.
//
// Ordre de priorité : liste plateforme, puis liste commune, puis présence de `tenantId`. Un modèle
// qui n'entre dans aucune catégorie est « non classé » : refusé à l'exécution, et signalé par la
// vérification automatique (FR-022) via `listModelClassification()`.
import { generatedDatamodel, indexDatamodel, type DmmfDatamodelLike } from './dmmf';

export type ModelKind = 'tenant' | 'platform' | 'common';

export const PLATFORM_MODELS: readonly string[] = Object.freeze([
  'Tenant',
  'TenantSuspension',
  'Account',
  'AccountToken',
  'TenantInvitation',
  'PlatformAudit',
]);

export const COMMON_MODELS: readonly string[] = Object.freeze([
  'IntercalaireCategory',
  'PermissionLevel',
  'AuditAction',
  'WfTool',
]);

/**
 * Modèles tenant (ils ont `tenantId`) lisibles et écrivables SANS filtre en contexte plateforme :
 * recherche d'une clé d'agent par son empreinte avant authentification, racines de connecteurs
 * attribuées par l'exploitant. En contexte tenant, ils sont filtrés comme les autres.
 */
export const OPERATOR_ACCESSIBLE_TENANT_MODELS: readonly string[] = Object.freeze([
  'ScanAgentKey',
  'ConnectorRoot',
]);

/** Modèle plateforme dont seule la création est permise (journal non modifiable, FR-044). */
export const APPEND_ONLY_PLATFORM_MODELS: readonly string[] = Object.freeze(['PlatformAudit']);

export class UnclassifiedModelError extends Error {
  constructor(name: string) {
    super(`Modèle non classé pour le cloisonnement des tenants : ${name}.`);
    this.name = 'UnclassifiedModelError';
  }
}

/** Catégorie d'un modèle ; lève `UnclassifiedModelError` si le modèle n'est pas classé. */
export function classifyModel(name: string, hasTenantIdField: boolean): ModelKind {
  if (PLATFORM_MODELS.includes(name)) return 'platform';
  if (COMMON_MODELS.includes(name)) return 'common';
  if (hasTenantIdField) return 'tenant';
  throw new UnclassifiedModelError(name);
}

/** Classification de tous les modèles du DMMF (celui du client généré par défaut), sans lever. */
export function listModelClassification(
  datamodel: DmmfDatamodelLike = generatedDatamodel(),
): { name: string; kind: ModelKind | 'unclassified' }[] {
  const index = indexDatamodel(datamodel);
  return [...index.values()].map((model) => {
    try {
      return { name: model.name, kind: classifyModel(model.name, model.hasTenantId) };
    } catch {
      return { name: model.name, kind: 'unclassified' as const };
    }
  });
}
