import {
  type CanActivate,
  type ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { t } from '../../i18n';
import { requireTenantId, type AuthUser } from '../auth/auth.types';

/** Générations autorisées par utilisateur et par fenêtre. */
export const AUTHORING_RATE_LIMIT_PER_MINUTE = 5;
/** Largeur de la fenêtre glissante. */
export const AUTHORING_RATE_WINDOW_MS = 60_000;
/** Nombre maximal d'utilisateurs suivis : borne dure de la mémoire. */
export const AUTHORING_RATE_MAX_KEYS = 20_000;

/**
 * Limite de débit de la génération de workflows : `AUTHORING_RATE_LIMIT_PER_MINUTE` par appartenance
 * (`user.userId`, utilisateur du tenant) ET par tenant, fenêtre glissante : la clé de comptage est le couple
 * (tenant, appartenance), jamais le compte seul ni l'appartenance seule (deux tenants ne partagent aucun
 * compteur ; un même compte dans deux tenants a deux compteurs). Même principe que `DraftingRateLimitGuard`.
 *
 * LIMITE ASSUMÉE : état en mémoire du processus (non partagé entre instances, perdu au redémarrage).
 * Le budget IA (garde W2) reste la borne de coût ; ce garde freine seulement les rafales.
 */
@Injectable()
export class AuthoringRateLimitGuard implements CanActivate {
  /** Horloge (ms) ; remplaçable en test. */
  clock: () => number = () => Date.now();

  private readonly hits = new Map<string, number[]>();
  private lastPurge = 0;

  canActivate(context: ExecutionContext): boolean {
    const http = context.switchToHttp();
    const user = http.getRequest<{ user?: AuthUser }>().user;
    // Non authentifié : les gardes d'authentification refusent déjà ; rien à compter ici.
    if (!user) return true;

    // Clé (tenant, appartenance) ; une identité sans tenant est refusée (401), jamais comptée à part.
    const key = `${requireTenantId(user)}:${user.userId}`;
    const now = this.clock();
    this.purge(now);

    const limit = AUTHORING_RATE_LIMIT_PER_MINUTE;
    const recent = (this.hits.get(key) ?? []).filter((hit) => hit > now - AUTHORING_RATE_WINDOW_MS);

    if (recent.length >= limit) {
      this.hits.set(key, recent);
      const retryAfter = Math.max(1, Math.ceil((recent[0] + AUTHORING_RATE_WINDOW_MS - now) / 1000));
      const res = http.getResponse<{ setHeader?: (name: string, value: string) => void }>();
      res.setHeader?.('Retry-After', String(retryAfter));
      throw new HttpException(
        t('Trop de requêtes : limite de {limit} générations par minute atteinte. Réessayez dans {retryAfter} s.', {
          limit,
          retryAfter,
        }),
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    recent.push(now);
    // Réinsertion : l'ordre d'insertion de la Map suit l'activité (éviction du plus ancien).
    this.hits.delete(key);
    this.hits.set(key, recent);
    while (this.hits.size > AUTHORING_RATE_MAX_KEYS) {
      const oldest = this.hits.keys().next();
      if (oldest.done) break;
      this.hits.delete(oldest.value);
    }
    return true;
  }

  /** Nombre d'utilisateurs suivis (tests, supervision). */
  get trackedKeys(): number {
    return this.hits.size;
  }

  private purge(now: number): void {
    if (now - this.lastPurge < AUTHORING_RATE_WINDOW_MS) return;
    this.lastPurge = now;
    for (const [key, times] of this.hits) {
      if (times.length === 0 || times[times.length - 1] <= now - AUTHORING_RATE_WINDOW_MS) {
        this.hits.delete(key);
      }
    }
  }
}
