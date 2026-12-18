// Libellés de la zone « connecteurs » qui vivent hors du dossier (lib/connecteurs.ts, @archivage/types)
// et sont donc traduits ici, à l'affichage. Logique pure : le traducteur est un paramètre
// (français par défaut, pour que les comportements existants restent identiques).
import type { GedConnectorOAuthInfo, GedSourceMode } from '@archivage/types';
import {
  GED_SOURCE_CONNECTOR_STATUS_LABELS,
  GED_SOURCE_ITEM_STATE_LABELS,
  GED_SOURCE_MODE_LABELS,
  GED_SYNC_RUN_STATUS_LABELS,
  MODE_HELP,
  OAUTH_PROVIDER_LABELS,
  OAUTH_STATUS_LABELS,
  RIGHTS_HELP,
  type GedSourceConnectorStatus,
  type GedSourceItemState,
  type GedSyncRunStatus,
  type OAuthStatus,
} from '../../lib/connecteurs';
import { createTranslator } from '../../i18n/translate';
import type { TFunction } from '../../i18n/types';

const FR: TFunction = createTranslator('fr').t;

/** Les libellés d'énumérations viennent du contrat (français) : la clé du dictionnaire est ce texte. */
export const modeLabel = (mode: GedSourceMode, t: TFunction = FR): string =>
  t(GED_SOURCE_MODE_LABELS[mode]);
export const modeHelp = (mode: GedSourceMode, t: TFunction = FR): string => t(MODE_HELP[mode]);
export const rightsHelp = (t: TFunction = FR): string => t(RIGHTS_HELP);
export const connectorStatusLabel = (s: GedSourceConnectorStatus, t: TFunction = FR): string =>
  t(GED_SOURCE_CONNECTOR_STATUS_LABELS[s]);
export const runStatusLabel = (s: GedSyncRunStatus, t: TFunction = FR): string =>
  t(GED_SYNC_RUN_STATUS_LABELS[s]);
export const itemStateLabel = (s: GedSourceItemState, t: TFunction = FR): string =>
  t(GED_SOURCE_ITEM_STATE_LABELS[s]);
export const oauthStatusLabel = (
  s: Exclude<OAuthStatus, 'not_applicable'>,
  t: TFunction = FR,
): string => t(OAUTH_STATUS_LABELS[s]);

/** « Autoriser avec Google » ; « Autoriser de nouveau avec Microsoft » si déjà autorisé ou expiré. */
export function oauthButtonText(
  oauth: GedConnectorOAuthInfo,
  status: OAuthStatus,
  t: TFunction = FR,
): string {
  const provider = OAUTH_PROVIDER_LABELS[oauth.provider];
  return status === 'missing' || status === 'not_applicable'
    ? t('Autoriser avec {provider}', { provider })
    : t('Autoriser de nouveau avec {provider}', { provider });
}

/** Périmètres sans effet sur les éléments du compte (miroir de lib/connecteurs.ts). */
const NEUTRAL_SCOPES = new Set(['openid', 'profile', 'email', 'offline_access']);
const isReadOnlyScope = (scope: string): boolean =>
  NEUTRAL_SCOPES.has(scope) || /(\.readonly|\.read(\.all|basic(\.all)?)?)$/i.test(scope);

/**
 * Texte d'aide des périmètres demandés (même logique que `oauthScopesHelp` de lib/connecteurs.ts :
 * « lecture seule » n'est affirmé que si TOUS les périmètres sont en lecture seule).
 */
export function oauthScopesText(oauth: GedConnectorOAuthInfo, t: TFunction = FR): string {
  const list = t('Autorisations demandées : {scopes}.', { scopes: oauth.scopes.join(', ') });
  const concerned = oauth.scopes.filter((s) => !NEUTRAL_SCOPES.has(s));
  if (concerned.length === 0 || !concerned.every(isReadOnlyScope)) {
    return t('DocuPro demande l’accès aux éléments du compte relié. {list}', { list });
  }
  const mail = concerned.filter((s) => /mail/i.test(s)).length;
  if (mail === concerned.length) {
    return t(
      'DocuPro demande un accès en lecture seule : il peut lire les messages du compte relié, jamais les modifier ni les supprimer. {list}',
      { list },
    );
  }
  if (mail === 0) {
    return t(
      'DocuPro demande un accès en lecture seule : il peut lire les fichiers du compte relié, jamais les modifier ni les supprimer. {list}',
      { list },
    );
  }
  return t(
    'DocuPro demande un accès en lecture seule : il peut lire les éléments (fichiers, messages) du compte relié, jamais les modifier ni les supprimer. {list}',
    { list },
  );
}

/** Config prête à l'affichage (sans la clé `rights`) : comme `displayConfig`, booléens traduits. */
export function displayConfigText(
  config: Record<string, unknown> | null,
  t: TFunction = FR,
): { key: string; value: string }[] {
  const isRecord = (v: unknown): v is Record<string, unknown> =>
    typeof v === 'object' && v !== null && !Array.isArray(v);
  return Object.entries(config ?? {})
    .filter(([k]) => k !== 'rights')
    .map(([key, v]) => ({
      key,
      value: Array.isArray(v)
        ? v.join(', ')
        : isRecord(v)
          ? JSON.stringify(v)
          : typeof v === 'boolean'
            ? v
              ? t('Oui')
              : t('Non')
            : String(v ?? ''),
    }));
}
