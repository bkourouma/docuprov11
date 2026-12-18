import {
  type CanActivate,
  type ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { getTenantContext } from '@archivage/db';
import { GED_DRAFT_RATE_LIMIT_PER_MINUTE } from '@archivage/types';
import type { AuthUser } from '../auth/auth.types';
import { t } from '../../i18n';

/** Largeur de la fenêtre glissante. */
export const DRAFTING_RATE_WINDOW_MS = 60_000;
/** Nombre maximal d'utilisateurs suivis : borne dure de la mémoire. */
export const DRAFTING_RATE_MAX_KEYS = 20_000;

/** Clé de compteur : tenant de la session (jeton, sinon contexte) puis appartenance. */
function rateKey(user: AuthUser): string {
  const tenantId = user.tenantId ?? getTenantContext()?.tenantId ?? 0;
  return `${tenantId}:${user.userId}`;
}

/**
 * Limite de débit de la génération de brouillons : `GED_DRAFT_RATE_LIMIT_PER_MINUTE` par
 * utilisateur (`user.userId`, identifiant d'appartenance) ET par tenant, fenêtre glissante, un seul
 * compteur. La clé est `<tenantId>:<userId>` : deux tenants ne partagent jamais un compteur, même
 * si leurs identifiants d'appartenance coïncident.
 *
 * LIMITE ASSUMÉE : l'état est en mémoire du processus (non partagé entre instances, perdu au
 * redémarrage). Il borne le coût des appels de génération ; un quota strict exigerait Redis.
 * Mémoire bornée : au plus `DRAFTING_RATE_MAX_KEYS` clés, chacune avec au plus `limite` horodatages.
 */
@Injectable()
export class DraftingRateLimitGuard implements CanActivate {
  /** Horloge (ms) ; remplaçable en test. */
  clock: () => number = () => Date.now();

  private readonly hits = new Map<string, number[]>();
  private lastPurge = 0;

  canActivate(context: ExecutionContext): boolean {
    const http = context.switchToHttp();
    const user = http.getRequest<{ user?: AuthUser }>().user;
    // Non authentifié : les gardes d'authentification refusent déjà ; rien à compter ici.
    if (!user) return true;

    const now = this.clock();
    this.purge(now);
    const key = rateKey(user);

    const limit = GED_DRAFT_RATE_LIMIT_PER_MINUTE;
    const recent = (this.hits.get(key) ?? []).filter((hit) => hit > now - DRAFTING_RATE_WINDOW_MS);

    if (recent.length >= limit) {
      this.hits.set(key, recent);
      const retryAfter = Math.max(1, Math.ceil((recent[0] + DRAFTING_RATE_WINDOW_MS - now) / 1000));
      const res = http.getResponse<{ setHeader?: (name: string, value: string) => void }>();
      res.setHeader?.('Retry-After', String(retryAfter));
      throw new HttpException(
        t('Trop de requêtes : limite de {limit} brouillons par minute atteinte. Réessayez dans {retryAfter} s.', {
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
    while (this.hits.size > DRAFTING_RATE_MAX_KEYS) {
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
    if (now - this.lastPurge < DRAFTING_RATE_WINDOW_MS) return;
    this.lastPurge = now;
    for (const [key, times] of this.hits) {
      if (times.length === 0 || times[times.length - 1] <= now - DRAFTING_RATE_WINDOW_MS) {
        this.hits.delete(key);
      }
    }
  }
}
