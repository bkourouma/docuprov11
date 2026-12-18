import { type ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import type { Observable } from 'rxjs';
import type { AuthUser } from './auth.types';
import { IS_PUBLIC_KEY } from './public.decorator';
import { ALLOW_SCAN_AGENT_KEY } from './scan-agent-key.decorator';
import type { RequestWithTenantAccess } from './tenant-access';

/** Identité machine attachée à la requête quand la clé de service est reconnue. */
const SCAN_AGENT_USER: AuthUser = {
  userId: -1,
  username: 'scan-agent',
  isAdmin: false,
  userGroupId: null,
  isScanAgent: true,
};

/**
 * Global guard: requires a valid JWT unless the route is marked @Public().
 *
 * Les routes `@AllowScanAgentKey()` acceptent en plus l'en-tête `X-Api-Key` : l'agent de
 * numérisation est un service installé sur un poste, il ne doit pas porter le compte ni le mot de
 * passe d'un utilisateur. La clé est reconnue (empreinte, révocation, tenant, clé historique) par
 * `TenantContextMiddleware`, qui ouvre aussi le contexte du tenant de la clé ; ce garde ne fait
 * que poser l'identité machine, rattachée à ce tenant. Les erreurs d'état (tenant suspendu...)
 * sont traduites par `TenantAccessGuard`.
 */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private readonly reflector: Reflector) {
    super();
  }

  override canActivate(
    context: ExecutionContext,
  ): boolean | Promise<boolean> | Observable<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets)) return true;

    const request = context.switchToHttp().getRequest<RequestWithTenantAccess>();
    const access = request.tenantAccess;
    if (
      this.reflector.getAllAndOverride<boolean>(ALLOW_SCAN_AGENT_KEY, targets) &&
      access?.source === 'api_key' &&
      access.tenantId !== undefined
    ) {
      request.user = { ...SCAN_AGENT_USER, tenantId: access.tenantId, tokenType: 'tenant' };
      return true;
    }

    return super.canActivate(context) as boolean | Promise<boolean> | Observable<boolean>;
  }
}
