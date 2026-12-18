import { runAsPlatform, runAsTenant } from '@archivage/db';
import { Injectable, type NestMiddleware } from '@nestjs/common';
import { AuthAccessService } from './auth-access.service';
import type { RequestWithTenantAccess } from './tenant-access';

/**
 * Ouvre le contexte tenant de la requête, pour TOUT le pipeline (gardes, intercepteurs, pipes,
 * handler).
 *
 * C'est un middleware et non un garde : `AsyncLocalStorage.enterWith` posé après un `await` dans
 * un garde ne remonte pas à l'appelant, et des gardes d'autres modules interrogent la base avant
 * les intercepteurs. Ici, `next()` est appelé À L'INTÉRIEUR de `runAsTenant` : tout ce que Nest
 * exécute ensuite pour cette requête hérite du contexte.
 *
 * Il ne refuse jamais lui-même : il dépose l'état d'accès sur `req.tenantAccess` et ne donne un
 * contexte que si l'état est `ok`. `TenantAccessGuard` traduit les autres états en erreurs, et
 * `JwtAuthGuard` répond 401 quand rien n'est exploitable. Sans contexte, toute requête sur un
 * modèle tenant échoue côté base (le cloisonnement est toujours actif).
 */
@Injectable()
export class TenantContextMiddleware implements NestMiddleware {
  constructor(private readonly access: AuthAccessService) {}

  async use(req: RequestWithTenantAccess, _res: unknown, next: (error?: unknown) => void): Promise<void> {
    let access;
    try {
      access = await this.access.resolve(req.headers);
    } catch (error) {
      // Panne de la base : on ne devine pas l'accès, la requête échoue (500).
      next(error);
      return;
    }
    req.tenantAccess = access;

    if (access.state === 'ok') {
      if (access.tokenType === 'platform') {
        // Session d'exploitant : contexte plateforme (aucun accès au contenu d'un tenant).
        runAsPlatform(() => next());
        return;
      }
      if (access.tokenType === 'tenant' && access.tenantId !== undefined) {
        runAsTenant(
          {
            tenantId: access.tenantId,
            userId: access.userId ?? null,
            accountId: access.accountId ?? null,
            isOperator: access.isOperator === true,
          },
          () => next(),
        );
        return;
      }
    }
    // Jeton de sélection, état refusé ou aucun jeton : pas de contexte.
    next();
  }
}
