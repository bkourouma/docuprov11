import { normalizeIp as groupIpv6Subnet, type ThrottlerOptions } from '@nestjs/throttler';
import { MAX_TRUSTED_PROXY_HOPS, resolveClientIp } from '../collab/server/collab-client-ip';

/**
 * Limiteur de débit de la connexion (`POST /auth/login`) : réglages et pisteurs.
 *
 * Deux limites indépendantes, comptées par `@nestjs/throttler` (voir `LoginThrottlerGuard`) :
 * - par ADRESSE IP du client ;
 * - par IDENTIFIANT soumis, que le compte existe ou non (la réponse ne dit donc rien de son
 *   existence).
 *
 * Chaque essai compte, réussi ou non. Au-delà du seuil, la route répond 429 avec `Retry-After`
 * jusqu'à la fin du blocage, qui dure une fenêtre.
 *
 * Les compteurs vivent dans la mémoire du processus, comme les autres limiteurs de l'API
 * (assistant, collaboration, webhook WhatsApp) : ils repartent de zéro au redémarrage et ne sont
 * pas partagés entre plusieurs instances.
 */

/** Nom de la limite par adresse IP (entre dans la clé de comptage). */
export const LOGIN_THROTTLE_IP = 'login-ip';
/** Nom de la limite par identifiant (entre dans la clé de comptage). */
export const LOGIN_THROTTLE_IDENTIFIER = 'login-identifiant';

/** Message du 429, le même pour les deux limites : il ne dit pas laquelle a joué. */
export const LOGIN_THROTTLED_MESSAGE = 'Trop d’essais de connexion. Réessayez plus tard.';

/** Bornes acceptées en configuration. */
export const LOGIN_THROTTLE_MAX_LIMIT = 100_000;
export const LOGIN_THROTTLE_MAX_WINDOW_SECONDS = 86_400;

/**
 * Valeurs par défaut, validées le 2026-12-07 : ce sont des décisions de produit, réglables par
 * variable d'environnement (voir `.env.example`).
 *
 * - Par identifiant : 10 essais par quart d'heure. Quelques fautes de frappe passent ; un compte
 *   donné ne peut pas être essayé plus d'une dizaine de fois par quart d'heure.
 * - Par adresse IP : 30 essais par minute. Volontairement large : derrière un proxy non déclaré
 *   (`AUTH_LOGIN_TRUST_PROXY`), tous les utilisateurs partagent l'adresse du proxy, et un bureau
 *   entier se connecte le matin dans la même minute.
 */
export const LOGIN_THROTTLE_DEFAULTS = {
  ipLimit: 30,
  ipWindowSeconds: 60,
  identifierLimit: 10,
  identifierWindowSeconds: 900,
  trustProxy: 0,
} as const;

export interface LoginThrottleSettings {
  /** Essais par fenêtre et par adresse IP ; 0 = limite désactivée. */
  ipLimit: number;
  ipWindowSeconds: number;
  /** Essais par fenêtre et par identifiant ; 0 = limite désactivée. */
  identifierLimit: number;
  identifierWindowSeconds: number;
  /** Nombre de proxys de confiance devant l'API ; 0 = `X-Forwarded-For` ignoré. */
  trustProxy: number;
}

/** Entier décimal dans `[min, max]`, sinon `fallback`. */
function intSetting(raw: unknown, fallback: number, min: number, max: number): number {
  const text = typeof raw === 'number' ? String(raw) : typeof raw === 'string' ? raw.trim() : '';
  if (!/^\d{1,6}$/.test(text)) return fallback;
  const n = Number(text);
  return n >= min && n <= max ? n : fallback;
}

/**
 * Lit les réglages (`AUTH_LOGIN_*`). L'environnement est déjà validé au démarrage
 * (`config/env.ts`) ; une valeur absente ou hors bornes retombe ici sur le défaut, jamais sur
 * « sans limite ».
 */
export function readLoginThrottleSettings(get: (key: string) => unknown): LoginThrottleSettings {
  const d = LOGIN_THROTTLE_DEFAULTS;
  return {
    ipLimit: intSetting(get('AUTH_LOGIN_IP_LIMIT'), d.ipLimit, 0, LOGIN_THROTTLE_MAX_LIMIT),
    ipWindowSeconds: intSetting(
      get('AUTH_LOGIN_IP_WINDOW_SECONDS'),
      d.ipWindowSeconds,
      1,
      LOGIN_THROTTLE_MAX_WINDOW_SECONDS,
    ),
    identifierLimit: intSetting(
      get('AUTH_LOGIN_ID_LIMIT'),
      d.identifierLimit,
      0,
      LOGIN_THROTTLE_MAX_LIMIT,
    ),
    identifierWindowSeconds: intSetting(
      get('AUTH_LOGIN_ID_WINDOW_SECONDS'),
      d.identifierWindowSeconds,
      1,
      LOGIN_THROTTLE_MAX_WINDOW_SECONDS,
    ),
    trustProxy: intSetting(get('AUTH_LOGIN_TRUST_PROXY'), d.trustProxy, 0, MAX_TRUSTED_PROXY_HOPS),
  };
}

/**
 * Identifiant soumis, ramené à une forme unique pour le comptage : espaces de bord retirés (comme
 * le fait `loginSchema`), forme Unicode et casse neutralisées. Deux écritures du même identifiant
 * partagent ainsi un seul compteur. `null` si le corps n'en porte pas (le schéma répondra 400).
 */
export function loginIdentifier(body: unknown): string | null {
  if (typeof body !== 'object' || body === null) return null;
  const raw = (body as { username?: unknown }).username;
  if (typeof raw !== 'string') return null;
  const value = raw.normalize('NFKC').trim().toLowerCase();
  return value === '' ? null : value;
}

/** Ce que le pisteur lit d'une requête Express. */
export interface LoginRequestLike {
  ip?: string;
  socket?: { remoteAddress?: string };
  headers?: Record<string, string | string[] | undefined>;
  body?: unknown;
}

/**
 * Adresse du client pour la limite par IP : celle du socket, ou l'entrée de `X-Forwarded-For`
 * ajoutée par le dernier proxy de confiance (`trustProxy` sauts, voir `resolveClientIp`). Les
 * adresses IPv6 sont regroupées par sous-réseau /64 : un même abonné en dispose d'autant qu'il veut.
 */
export function loginClientAddress(req: LoginRequestLike, trustProxy: number): string {
  const address = resolveClientIp(
    req.socket?.remoteAddress ?? req.ip,
    req.headers?.['x-forwarded-for'],
    trustProxy,
  );
  return groupIpv6Subnet(address);
}

/** Les limites actives, dans la forme attendue par `ThrottlerModule`. Une limite à 0 est omise. */
export function buildLoginThrottlers(settings: LoginThrottleSettings): ThrottlerOptions[] {
  const throttlers: ThrottlerOptions[] = [];
  if (settings.ipLimit > 0) {
    throttlers.push({
      name: LOGIN_THROTTLE_IP,
      limit: settings.ipLimit,
      ttl: settings.ipWindowSeconds * 1000,
      getTracker: (req) => loginClientAddress(req as LoginRequestLike, settings.trustProxy),
    });
  }
  if (settings.identifierLimit > 0) {
    throttlers.push({
      name: LOGIN_THROTTLE_IDENTIFIER,
      limit: settings.identifierLimit,
      ttl: settings.identifierWindowSeconds * 1000,
      // Corps sans identifiant : rien à compter ici, la validation du corps répondra 400.
      skipIf: (context) =>
        loginIdentifier(context.switchToHttp().getRequest<LoginRequestLike>().body) === null,
      getTracker: (req) => loginIdentifier((req as LoginRequestLike).body) ?? '',
    });
  }
  return throttlers;
}
