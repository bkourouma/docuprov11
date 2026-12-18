import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { GED_AI_API_KEY_REF_REGEX, GedAiMode } from '@archivage/types';
import { t } from '../../i18n';

/** Réglages que SEUL l'exploitant fixe : fournisseur, modèles, point d'accès, référence de clé, seuils. */
export const OPERATOR_AI_FIELDS = [
  'provider',
  'model',
  'embeddingModel',
  'embeddingDimension',
  'endpoint',
  'apiKeyRef',
  'autoApplyThreshold',
  'timeoutSeconds',
] as const;

/** Réglages que l'administrateur d'un tenant peut modifier. */
export const TENANT_ADMIN_AI_FIELDS = ['mode', 'maskingEnabled'] as const;

export type OperatorAiField = (typeof OPERATOR_AI_FIELDS)[number];
export type TenantAdminAiField = (typeof TENANT_ADMIN_AI_FIELDS)[number];

/** Partie de la ligne `ged_ai_setting` que la politique lit. */
export interface AiPolicyRow {
  provider: string | null;
  endpoint: string | null;
  apiKeyRef?: string | null;
  maskingEnabled?: boolean;
}

const OPERATOR_FIELD_SET: ReadonlySet<string> = new Set(OPERATOR_AI_FIELDS);
const TENANT_ADMIN_FIELD_SET: ReadonlySet<string> = new Set(TENANT_ADMIN_AI_FIELDS);

/**
 * Corps d'une mise à jour faite par l'administrateur d'un tenant : refuse tout champ réservé à
 * l'exploitant (403) et tout champ inconnu (400). Les valeurs ne sont pas examinées ici.
 */
export function assertTenantAdminAiUpdate(dto: Record<string, unknown>): void {
  const keys = Object.keys(dto);
  const reserved = keys.filter((k) => OPERATOR_FIELD_SET.has(k));
  if (reserved.length > 0) {
    throw new ForbiddenException({
      code: 'AI_FIELD_OPERATOR_ONLY',
      message: t("Ce réglage est fixé par l'exploitant de la plateforme."),
      issues: reserved.map((field) => ({ field })),
    });
  }
  const unknown = keys.filter((k) => !TENANT_ADMIN_FIELD_SET.has(k));
  if (unknown.length > 0) {
    throw new BadRequestException({
      code: 'AI_FIELD_UNKNOWN',
      message: t('Réglage inconnu.'),
      issues: unknown.map((field) => ({ field })),
    });
  }
}

/**
 * Le mode demandé par l'administrateur du tenant est-il permis au vu de ce que l'exploitant a fixé ?
 * Mode 0 : toujours. Mode 1 : un point d'accès fixé par l'exploitant. Mode 2 : un fournisseur fixé
 * par l'exploitant et le masquage actif (état résultant : `maskingEnabled` si fourni, sinon la ligne).
 */
export function validateTenantAdminMode(
  mode: number,
  row: AiPolicyRow | null,
  maskingEnabled: boolean = row?.maskingEnabled ?? true,
): void {
  if (mode === GedAiMode.Desactivee) return;
  if (mode === GedAiMode.Locale) {
    if (!row?.endpoint) {
      throw new BadRequestException(
        t("Le mode local n'est pas disponible : l'exploitant n'a pas encore fixé le point d'accès du modèle."),
      );
    }
    return;
  }
  if (mode === GedAiMode.Cloud) {
    if (!row?.provider) {
      throw new BadRequestException(
        t("Le mode cloud n'est pas disponible : l'exploitant n'a pas encore fixé le fournisseur."),
      );
    }
    if (!maskingEnabled) {
      throw new BadRequestException(t('Le masquage des données est obligatoire en mode cloud.'));
    }
    return;
  }
  throw new BadRequestException(t("Mode d'usage de l'IA inconnu."));
}

/** Octets d'une adresse IPv4 décimale pointée, ou `null`. */
function ipv4Octets(host: string): number[] | null {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!m) return null;
  const octets = m.slice(1).map(Number);
  return octets.every((o) => o <= 255) ? octets : null;
}

function isInternalIpv4([a, b]: number[]): boolean {
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 169 && b === 254) ||
    (a === 172 && b! >= 16 && b! <= 31) ||
    (a === 192 && b === 168)
  );
}

/** Premier groupe de 16 bits d'une IPv6 (écriture compressée acceptée), ou `null` si illisible. */
function ipv6Groups(host: string): number[] | null {
  if (!/^[0-9a-f:.]+$/.test(host) || !host.includes(':')) return null;
  let text = host;
  const tail = /(\d{1,3}(?:\.\d{1,3}){3})$/.exec(text);
  if (tail) {
    const o = ipv4Octets(tail[1]!);
    if (!o) return null;
    text = text.slice(0, -tail[1]!.length) + ((o[0]! << 8) | o[1]!).toString(16) + ':' + ((o[2]! << 8) | o[3]!).toString(16);
  }
  const halves = text.split('::');
  if (halves.length > 2) return null;
  const parse = (s: string) => (s === '' ? [] : s.split(':'));
  const head = parse(halves[0]!);
  const rest = halves.length === 2 ? parse(halves[1]!) : [];
  const missing = 8 - head.length - rest.length;
  if (halves.length === 1 ? head.length !== 8 : missing < 1) return null;
  const all = [...head, ...Array<string>(halves.length === 2 ? missing : 0).fill('0'), ...rest];
  const groups = all.map((g) => (/^[0-9a-f]{1,4}$/.test(g) ? parseInt(g, 16) : NaN));
  return groups.length === 8 && groups.every((g) => !Number.isNaN(g)) ? groups : null;
}

function isInternalIpv6(groups: number[]): boolean {
  const [g0, g1, g2, g3, g4, g5, g6, g7] = groups as [number, number, number, number, number, number, number, number];
  if (groups.every((g) => g === 0)) return true; // ::
  if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0 && g6 === 0 && g7 === 1) return true; // ::1
  if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0xffff) {
    // IPv4 inscrite dans une IPv6 : on juge l'IPv4.
    return isInternalIpv4([g6 >> 8, g6 & 255, g7 >> 8, g7 & 255]);
  }
  if ((g0 & 0xfe00) === 0xfc00) return true; // fc00::/7
  if ((g0 & 0xffc0) === 0xfe80) return true; // fe80::/10
  return false;
}

/**
 * L'adresse (URL ou nom d'hôte) vise-t-elle le réseau interne : boucle locale, plages privées,
 * lien local, noms `localhost`, `*.local`, `*.internal` ou sans point ? Une valeur illisible est
 * traitée comme interne (option la plus prudente).
 */
export function isInternalNetworkAddress(urlOrHost: string): boolean {
  const raw = (urlOrHost ?? '').trim();
  if (raw === '') return true;
  let hostname: string;
  try {
    hostname = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `http://${raw}`).hostname;
  } catch {
    return true;
  }
  let host = hostname.toLowerCase().replace(/\.$/, '');
  if (host.startsWith('[') && host.endsWith(']')) host = host.slice(1, -1);
  if (host === '') return true;

  const v4 = ipv4Octets(host);
  if (v4) return isInternalIpv4(v4);
  if (host.includes(':')) {
    const groups = ipv6Groups(host);
    return groups ? isInternalIpv6(groups) : true;
  }
  if (host === 'localhost' || host.endsWith('.localhost')) return true;
  if (host.endsWith('.local') || host.endsWith('.internal')) return true;
  return !host.includes('.');
}

/**
 * La clé commune de la plateforme (variable de la liste blanche désignée par la ligne, ou
 * `GED_AI_API_KEY`) n'est utilisable que si l'exploitant a fixé le fournisseur ET le point d'accès
 * de ce tenant. Une ligne non réglée par l'exploitant n'y donne jamais accès, et il faut qu'une clé
 * existe réellement dans l'environnement.
 */
export function resolveCommonKeyAllowed(
  row: AiPolicyRow | null,
  env: Record<string, string | undefined>,
): boolean {
  if (!row || !row.provider || !row.endpoint) return false;
  const present = (name: string) => typeof env[name] === 'string' && env[name]!.trim() !== '';
  const ref = row.apiKeyRef ?? null;
  if (ref !== null && !GED_AI_API_KEY_REF_REGEX.test(ref)) return false;
  return (ref !== null && present(ref)) || present('GED_AI_API_KEY');
}
