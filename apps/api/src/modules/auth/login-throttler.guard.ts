import { type ExecutionContext, Injectable } from '@nestjs/common';
import { ThrottlerException, ThrottlerGuard, type ThrottlerLimitDetail } from '@nestjs/throttler';
import { LOGIN_THROTTLED_MESSAGE } from './login-throttle';

/**
 * Garde de débit de `POST /auth/login`. Les limites et leurs pisteurs viennent de
 * `ThrottlerModule` (configuré dans `AuthModule`, voir `login-throttle.ts`).
 *
 * Seule la réponse de dépassement est propre à cette route : un 429 en français, le même pour les
 * deux limites, avec l'en-tête standard `Retry-After` (la bibliothèque, elle, suffixe l'en-tête du
 * nom de la limite).
 */
@Injectable()
export class LoginThrottlerGuard extends ThrottlerGuard {
  protected override async throwThrottlingException(
    context: ExecutionContext,
    detail: ThrottlerLimitDetail,
  ): Promise<void> {
    const seconds = Math.max(1, Math.ceil(detail.timeToBlockExpire));
    const { res } = this.getRequestResponse(context);
    this.setResponseHeader(res, 'Retry-After', String(seconds));
    throw new ThrottlerException(LOGIN_THROTTLED_MESSAGE);
  }
}
