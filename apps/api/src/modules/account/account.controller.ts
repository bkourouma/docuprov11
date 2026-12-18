import { Body, Controller, HttpCode, Patch, Post, UnauthorizedException, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthUser } from '../auth/auth.types';
import { Public } from '../auth/public.decorator';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import {
  emailProofRequestSchema,
  passwordResetConfirmSchema,
  tokenSchema,
  updateIdentitySchema,
  type EmailProofRequestDto,
  type PasswordResetConfirmDto,
  type TokenDto,
  type UpdateIdentityDto,
} from './account.dto';
import { EmailProofService } from './email-proof.service';
import { IdentityService } from './identity.service';
import { PasswordResetService } from './password-reset.service';
import { PublicRateLimitGuard } from './public-rate-limit.guard';

function accountIdOf(user: AuthUser): number {
  const { accountId } = user;
  if (typeof accountId !== 'number' || !Number.isSafeInteger(accountId) || accountId <= 0) {
    throw new UnauthorizedException();
  }
  return accountId;
}

/** Routes PUBLIQUES (lien reçu par e-mail) : réinitialisation du mot de passe et preuve d'adresse. */
@UseGuards(PublicRateLimitGuard)
@Controller('auth')
export class AccountPublicController {
  constructor(
    private readonly passwordReset: PasswordResetService,
    private readonly emailProof: EmailProofService,
  ) {}

  @Public()
  @Post('password-reset/inspect')
  @HttpCode(200)
  inspectPasswordReset(@Body(new ZodValidationPipe(tokenSchema)) body: TokenDto) {
    return this.passwordReset.inspect(body.token);
  }

  @Public()
  @Post('password-reset/confirm')
  @HttpCode(200)
  confirmPasswordReset(@Body(new ZodValidationPipe(passwordResetConfirmSchema)) body: PasswordResetConfirmDto) {
    return this.passwordReset.confirm(body.token, body.newPassword);
  }

  @Public()
  @Post('email-proof/confirm')
  @HttpCode(200)
  confirmEmailProof(@Body(new ZodValidationPipe(tokenSchema)) body: TokenDto) {
    return this.emailProof.confirm(body.token);
  }
}

/** Routes de la personne connectée sur SON compte (l'identité vient du jeton, jamais du corps). */
@Controller('account')
export class AccountController {
  constructor(
    private readonly emailProof: EmailProofService,
    private readonly identity: IdentityService,
  ) {}

  @Post('email-proof/request')
  @HttpCode(200)
  requestEmailProof(
    @Body(new ZodValidationPipe(emailProofRequestSchema)) body: EmailProofRequestDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.emailProof.request(accountIdOf(user), body);
  }

  @Patch('identity')
  updateIdentity(
    @Body(new ZodValidationPipe(updateIdentitySchema)) body: UpdateIdentityDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.identity.updateName(accountIdOf(user), body);
  }
}
