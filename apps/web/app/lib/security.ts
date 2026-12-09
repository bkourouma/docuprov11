import { getTranslator } from '../i18n/translate';
import type { TFunction, TnFunction } from '../i18n/types';
import { apiJson } from './api';

/** Traducteur français : valeur par défaut des paramètres `t` / `tn` facultatifs ci-dessous. */
const frTr = getTranslator('fr');

/**
 * Sécurité Documentaire — types + clients typés, sur le patron de `archives.ts`.
 *
 * Les écrans « Demandes d'accès document » et « Sécurité par classification » ont été retirés de
 * l'interface (2026-08-04) : leurs clients (`accessInquiriesApi`, `plansWithTypesApi`) sont partis
 * avec eux. Les endpoints API restent en place (`AccessInquiriesController`,
 * `GET /referentials/plans-with-document-types`) — un client web est trivial à réécrire si ces
 * écrans reviennent.
 */

/**
 * Seuils du niveau de permission EFFECTIF (2026-08-04) — mêmes valeurs que le backend
 * (`DocumentsService.getEffectivePermissionLevel`) : 1 Denied n'apparaît jamais ici (exclu des
 * écrans d'octroi), la base tient déjà lieu de refus.
 */
export const PERMISSION_LEVEL = {
  CONSULTATION: 2,
  MODIFICATION: 3,
  ADMINISTRATION: 4,
  ARCHIVISTIQUE: 5,
} as const;

export interface TypePermissionRow {
  documentTypePermissionId: number;
  documentTypeId: number;
  documentTypeLabel: string;
  permissionLevelId: number;
  permissionLevelName: string;
  /** Bénéficiaire : acteur nommé (`user`) ou rôle entier (`role`, ex-profil — 2026-08-06). */
  scope: 'user' | 'role';
  /** Renseigné pour `scope: 'role'` — clé de regroupement de l'écran « par rôle ». */
  roleId: number | null;
  userGroupId: number | null;
  label: string;
  groupName: string | null;
  startDate: string | null;
  endDate: string | null;
}

export interface GrantTypePermissionInput {
  documentTypeId: number;
  permissionLevelId: number;
  userGroupId?: number;
  roleId?: number;
  startDate?: string;
  endDate?: string;
}

export const typePermissionsApi = {
  list: () => apiJson<TypePermissionRow[]>('/referentials/document-type-permissions'),
  grant: (body: GrantTypePermissionInput) =>
    apiJson<unknown>('/referentials/document-type-permissions', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  revoke: (id: number) =>
    apiJson<{ deleted: number }>(`/referentials/document-type-permissions/${id}`, { method: 'DELETE' }),
};

/** Même forme que `RefApi<T>` (`components/mail/MailRefPage.tsx`) — réutilisée telle quelle. */
export interface ConfidentialiteArchiveRow {
  confidentialiteId: number;
  label: string;
  rank: number;
}

export const confidentialitesArchivesApi = {
  list: () => apiJson<ConfidentialiteArchiveRow[]>('/referentials/confidentialites'),
  create: (body: Record<string, unknown>) =>
    apiJson<ConfidentialiteArchiveRow>('/referentials/confidentialites', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  update: (id: number, body: Record<string, unknown>) =>
    apiJson<ConfidentialiteArchiveRow>(`/referentials/confidentialites/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  remove: (id: number) => apiJson<{ deactivated: boolean }>(`/referentials/confidentialites/${id}`, { method: 'DELETE' }),
};

/** Nombre accordé en français : 0 et 1 au singulier (« 1 droit », « 0 droit », « 2 droits »). */
export const pluralFr = (n: number, one: string, many: string = `${one}s`): string =>
  `${n} ${n > 1 ? many : one}`;

/**
 * Total de la pagination par bénéficiaire (rôles ou utilisateurs, selon `scope`) et nombre de droits.
 * `t` et `tn` : traducteurs facultatifs (défaut : français), à passer depuis `useT()`. Chaque
 * bénéficiaire a ses propres formes plurielles (pas de pluriel par suffixe : l'arabe en a six).
 */
export const actorTotalLabel = (
  actors: number,
  scope: 'role' | 'user',
  rights: number,
  t: TFunction = frTr.t,
  tn: TnFunction = frTr.tn,
): string =>
  t('{actors} — {rights}', {
    actors:
      scope === 'role'
        ? tn(actors, '{count} rôle', '{count} rôles')
        : tn(actors, '{count} utilisateur', '{count} utilisateurs'),
    rights: rightsCountLabel(rights, tn),
  });

/** « 1 droit », « 0 droit », « 2 droits » dans la langue du traducteur `tn` (défaut : français). */
export const rightsCountLabel = (n: number, tn: TnFunction = frTr.tn): string =>
  tn(n, '{count} droit', '{count} droits');
