/**
 * Utilitaires communs de la suite E2E (sans dépendance au runner de tests).
 * Les specs importent d'abord `../../fixtures` ; ce module sert aux seeds et aux aides de module.
 */
export {
  ADMIN_PASSWORD,
  ADMIN_USER,
  MAIN_TENANT,
  OPERATOR_PASSWORD,
  OPERATOR_USER,
  SECOND_ADMIN_PASSWORD,
  SECOND_ADMIN_USER,
  SECOND_TENANT,
} from './constants';
export {
  ApiError,
  apiAs,
  createApiClient,
  loginApi,
  loginSession,
  type ApiClient,
  type LoginOptions,
  type LoginSession,
  type RawApi,
  type RequestOptions,
  type UploadFile,
  type UploadSpec,
} from './api-client';
export { operatorClient, readSecondTenant, storageStateFor } from './admin';
export { MailClient, type Mail, type MailFilter } from './mails';
export type { GlobalSeed, GlobalSeedContext } from './module-seeds';
export {
  createSharedAccount,
  createTenant,
  retryWhenThrottled,
  type SharedAccount,
  type TestTenant,
} from './tenants';
export { uniq } from './uniq';
export {
  API_URL,
  CAPTURES_DIR,
  CONNECTOR_FS_ROOT,
  REPO_ROOT,
  E2E_ROOT,
  MAIL_URL,
  WEB_URL,
} from './env';
