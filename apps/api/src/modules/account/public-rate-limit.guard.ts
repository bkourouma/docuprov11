import {
  type CanActivate,
  type ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';

/** Requêtes admises par adresse IP et par groupe de routes, dans une fenêtre fixe. */
export const PUBLIC_RATE_LIMIT = 30;
export const PUBLIC_RATE_WINDOW_MS = 60_000;
/** Borne de mémoire : au-delà, les fenêtres échues sont purgées. */
const MAX_KEYS = 20_000;

export const PUBLIC_RATE_LIMITED_MESSAGE = 'Trop de tentatives. Réessayez dans quelques instants.';

/**
 * Compteur à fenêtre fixe, en mémoire (propre au processus, comme les autres limiteurs de l'API).
 * Rend 0 si la requête est admise, sinon le nombre de secondes avant la fin de la fenêtre.
 */
export class FixedWindowCounter {
  private readonly windows = new Map<string, { count: number; resetAt: number }>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  hit(key: string): number {
    const now = this.now();
    if (this.windows.size > MAX_KEYS) this.prune(now);
    const entry = this.windows.get(key);
    if (!entry || entry.resetAt <= now) {
      this.windows.set(key, { count: 1, resetAt: now + this.windowMs });
      return 0;
    }
    entry.count += 1;
    return entry.count > this.limit ? Math.max(1, Math.ceil((entry.resetAt - now) / 1000)) : 0;
  }

  private prune(now: number): void {
    for (const [key, entry] of this.windows) {
      if (entry.resetAt <= now) this.windows.delete(key);
    }
  }
}

interface RequestLike {
  ip?: string;
  socket?: { remoteAddress?: string };
}
interface ResponseLike {
  setHeader?(name: string, value: string): void;
}

/**
 * Limite le débit des routes publiques qui portent un jeton reçu par e-mail (réinitialisation,
 * preuve d'adresse, invitations) : 429 + `Retry-After` au-delà du seuil, par IP et par contrôleur.
 */
@Injectable()
export class PublicRateLimitGuard implements CanActivate {
  private readonly counter = new FixedWindowCounter(PUBLIC_RATE_LIMIT, PUBLIC_RATE_WINDOW_MS);

  canActivate(context: ExecutionContext): boolean {
    const http = context.switchToHttp();
    const req = http.getRequest<RequestLike>();
    const ip = req.ip ?? req.socket?.remoteAddress ?? 'inconnue';
    const wait = this.counter.hit(`${context.getClass().name}:${ip}`);
    if (wait === 0) return true;
    http.getResponse<ResponseLike>().setHeader?.('Retry-After', String(wait));
    throw new HttpException(PUBLIC_RATE_LIMITED_MESSAGE, HttpStatus.TOO_MANY_REQUESTS);
  }
}
