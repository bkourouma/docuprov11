/**
 * Identités fixes de la pile E2E. Valeurs de test, en clair, pour une pile jetable : aucun secret.
 *
 * Le seed de base crée `admin` / `admin1234` et l'exploitant `operateur`, tous deux avec
 * changement de mot de passe forcé ; le global setup change ces mots de passe par l'API (ce qui lève
 * l'obligation), si bien que les deux comptes sont directement utilisables par les tests.
 */
export const ADMIN_USER = 'admin';
export const ADMIN_PASSWORD = 'E2e-Admin-2026';
/** Mot de passe posé par packages/db/prisma/seed.ts (avant le changement fait par le setup). */
export const SEED_ADMIN_PASSWORD = 'admin1234';
/** Premier espace (tenant 1), créé par le seed : celui de `page` et de `api`. */
export const MAIN_TENANT = {
  tenantId: 1,
  name: 'Organisation principale',
  slug: 'principal',
} as const;

/** Exploitant de la plateforme (console /platform), sans appartenance à un espace. */
export const OPERATOR_USER = 'operateur';
export const OPERATOR_PASSWORD = 'E2e-Exploitant-2026';
/** Mot de passe transmis au seed par SEED_OPERATOR_PASSWORD (à changer à la première connexion). */
export const SEED_OPERATOR_PASSWORD = 'E2e-Provisoire-2026';

/** Second espace, ouvert par le global setup au nom de l'exploitant. */
export const SECOND_TENANT = { name: 'Organisation seconde', slug: 'e2e-seconde' } as const;
export const SECOND_ADMIN_USER = 'admin-second';
export const SECOND_ADMIN_PASSWORD = 'E2e-Second-2026';
