import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { sessionRevoked } from './auth-errors';
import type { AuthUser, JwtPayload, SelectionJwtPayload } from './auth.types';

const isId = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v > 0;

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(config: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>('JWT_SECRET'),
    });
  }

  /**
   * Projette le jeton en identité. L'état d'accès (suspension, désactivation, époques de session)
   * est calculé par `TenantContextMiddleware` et appliqué par `TenantAccessGuard` ; ici on ne
   * refuse que ce qui n'a pas la forme attendue, dont les jetons d'avant les tenants (401
   * `SESSION_REVOKED` : réauthentification).
   */
  validate(payload: Partial<JwtPayload> | SelectionJwtPayload): AuthUser {
    if (payload?.typ === 'select') {
      if (!isId(payload.accountId)) throw sessionRevoked();
      return {
        userId: 0,
        username: '',
        isAdmin: false,
        userGroupId: null,
        accountId: payload.accountId,
        isOperator: false,
        tokenType: 'select',
      };
    }

    const p = payload as Partial<JwtPayload> | undefined;
    if (p?.typ === 'platform') {
      if (!isId(p.accountId)) throw sessionRevoked();
      return {
        userId: 0,
        username: p.username ?? '',
        isAdmin: false,
        userGroupId: null,
        fullName: p.fullName ?? null,
        accountId: p.accountId,
        isOperator: true,
        tokenType: 'platform',
      };
    }

    if (
      p?.typ !== 'tenant' ||
      !isId(p.userId) ||
      !isId(p.accountId) ||
      !isId(p.tenantId) ||
      typeof p.username !== 'string' ||
      typeof p.isAdmin !== 'boolean'
    ) {
      throw sessionRevoked();
    }
    return {
      userId: p.userId,
      username: p.username,
      isAdmin: p.isAdmin,
      userGroupId: p.userGroupId ?? null,
      fullName: p.fullName ?? null,
      tenantId: p.tenantId,
      accountId: p.accountId,
      isOperator: p.isOperator === true,
      tokenType: 'tenant',
    };
  }
}
