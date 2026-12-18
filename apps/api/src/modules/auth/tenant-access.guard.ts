import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ALLOW_TENANT_SELECTION_KEY } from './allow-tenant-selection.decorator';
import {
  accountDisabled,
  membershipDisabled,
  platformTokenRequired,
  sessionRevoked,
  tenantSuspended,
  tenantTokenRequired,
} from './auth-errors';
import { IS_PUBLIC_KEY } from './public.decorator';
import { PLATFORM_ROUTE_KEY } from './platform-route.decorator';
import { ALLOW_SCAN_AGENT_KEY } from './scan-agent-key.decorator';
import type { RequestWithTenantAccess } from './tenant-access';

/**
 * Garde global : traduit l'état d'accès posé par `TenantContextMiddleware` en erreurs HTTP sur les
 * routes non publiques.
 *
 * Il ne dépend pas de l'ordre d'exécution par rapport à `JwtAuthGuard` : sans état exploitable il
 * laisse la main à ce dernier (401), et il refuse de lui-même toute identité posée sans état.
 *
 *  - compte désactivé -> 401 `ACCOUNT_DISABLED` ; époque périmée ou ancien jeton -> 401 `SESSION_REVOKED` ;
 *  - tenant suspendu -> 403 `TENANT_SUSPENDED` ; appartenance désactivée -> 403 `MEMBERSHIP_DISABLED` ;
 *  - jeton de sélection ou d'exploitant sur une route de tenant -> 403 ;
 *  - jeton de tenant sur une route `@PlatformRoute()` -> 403.
 *
 * Exception voulue : sur une route `@AllowTenantSelection()` (changement d'organisation), un
 * tenant suspendu ou une appartenance désactivée n'empêchent pas de quitter ce tenant pour un
 * autre ; le compte et l'époque de session restent vérifiés.
 */
@Injectable()
export class TenantAccessGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets)) return true;

    const req = context.switchToHttp().getRequest<RequestWithTenantAccess>();
    const access = req.tenantAccess;
    const allowAgent = this.reflector.getAllAndOverride<boolean>(ALLOW_SCAN_AGENT_KEY, targets) === true;
    const allowSelection =
      this.reflector.getAllAndOverride<boolean>(ALLOW_TENANT_SELECTION_KEY, targets) === true;
    const platformRoute = this.reflector.getAllAndOverride<boolean>(PLATFORM_ROUTE_KEY, targets) === true;

    if (!access || access.state === 'none') {
      // Rien d'exploitable : `JwtAuthGuard` répond 401. Une identité sans état d'accès ne doit
      // jamais passer (middleware absent) : on refuse.
      if (req.user) throw sessionRevoked();
      return true;
    }

    // Clé d'agent : valable uniquement là où la route l'autorise.
    if (access.source === 'api_key') {
      if (!allowAgent) throw sessionRevoked();
      if (access.state === 'tenant_suspended') throw tenantSuspended();
      if (access.state !== 'ok') throw sessionRevoked();
      return true;
    }

    const leavingTenant = allowSelection && access.tokenType === 'tenant';
    switch (access.state) {
      case 'account_disabled':
        throw accountDisabled();
      case 'session_revoked':
        throw sessionRevoked();
      case 'tenant_suspended':
        if (!leavingTenant) throw tenantSuspended();
        break;
      case 'membership_disabled':
        if (!leavingTenant) throw membershipDisabled();
        break;
      default:
        break;
    }

    switch (access.tokenType) {
      case 'select':
        if (!allowSelection) throw tenantTokenRequired();
        if (platformRoute) throw platformTokenRequired();
        return true;
      case 'platform':
        if (!platformRoute) throw tenantTokenRequired();
        return true;
      case 'tenant':
        if (platformRoute) throw platformTokenRequired();
        // Défense en profondeur : l'identité authentifiée doit être celle dont le middleware a
        // vérifié l'état (même tenant, même appartenance).
        if (req.user && !(req.user.tenantId === access.tenantId && req.user.userId === access.userId)) {
          throw sessionRevoked();
        }
        return true;
      default:
        throw sessionRevoked();
    }
  }
}
