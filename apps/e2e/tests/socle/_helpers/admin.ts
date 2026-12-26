/**
 * Point UNIQUE d'import du paquet `apps/e2e/support` pour les aides du module socle.
 *
 * Contrat : `support/index.ts`, `support/env.ts`. Si un chemin ou un nom change, ne corriger QUE ce fichier.
 */
export {
  ADMIN_PASSWORD,
  ADMIN_USER,
  apiAs,
  createApiClient,
  loginApi,
  type ApiClient,
} from '../../../support';
/** Secret JWT de la pile de test (valeur de test, pas un secret réel). */
export { JWT_SECRET } from '../../../support/env';
