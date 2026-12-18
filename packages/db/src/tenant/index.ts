// Cloisonnement multi-tenant : contexte d'exécution, classification des modèles, extension Prisma.
export {
  currentTenantId,
  enterTenantContext,
  getTenantContext,
  getTenantScope,
  isPlatformContext,
  requireTenantContext,
  runAsPlatform,
  runAsTenant,
  TenantContextMissingError,
  TenantViolationError,
  type PlatformContextOptions,
  type TenantContext,
  type TenantScope,
} from './context';
export {
  APPEND_ONLY_PLATFORM_MODELS,
  classifyModel,
  COMMON_MODELS,
  listModelClassification,
  OPERATOR_ACCESSIBLE_TENANT_MODELS,
  PLATFORM_MODELS,
  UnclassifiedModelError,
  type ModelKind,
} from './classification';
export {
  TENANT_ID_FIELD,
  type DmmfDatamodelLike,
  type DmmfFieldLike,
  type DmmfModelLike,
} from './dmmf';
export { RAW_OPERATIONS, scopeArgs, scopeFilterWhere, scopeUniqueWhere } from './scope';
export {
  createPrismaClient,
  createTenantExtension,
  createTenantQueryHandler,
  type ExtendedPrismaClient,
  type TenantExtensionOptions,
  type TenantQueryHookParams,
} from './extension';
export { sqlTenantFilter, TENANT_ID_COLUMN, withTenantId } from './raw';
// Authentification : seule voie d'accès à `AppUser` hors contexte tenant (contexte interne non exporté).
export {
  MEMBERSHIP_AUTH_SELECT,
  readMembershipForAuth,
  readMembershipsForAuth,
  syncIdentityToMemberships,
  type MembershipAuthClient,
  type MembershipAuthRow,
  type MembershipIdentitySync,
} from './auth-memberships';
// Console de l'exploitant : agrégats et administrateurs d'un tenant (lectures étroites, FR-040).
export {
  readTenantAdmins,
  readTenantUsageCounters,
  TENANT_ADMINS_SQL,
  TENANT_COUNTERS_SQL,
  type TenantAdminSummary,
  type TenantUsageCounters,
} from './console-reads';
