import { Body, Controller, Get, HttpCode, Patch, Post, UseGuards } from '@nestjs/common';
import { AuthService, type LoginResult } from './auth.service';
import type { AuthUser } from './auth.types';
import { AllowTenantSelection } from './allow-tenant-selection.decorator';
import { CurrentUser } from './current-user.decorator';
import {
  changePasswordSchema,
  loginSchema,
  switchTenantSchema,
  updateLocaleSchema,
  type ChangePasswordDto,
  type LoginDto,
  type SwitchTenantDto,
  type UpdateLocaleDto,
} from './login.dto';
import { LoginThrottlerGuard } from './login-throttler.guard';
import { Public } from './public.decorator';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  /**
   * Débit limité par adresse IP et par identifiant : 429 + `Retry-After` au-delà (voir `login-throttle.ts`).
   * Réponse : session de tenant (un seul tenant actif), `selectionRequired` (plusieurs) ou session
   * d'exploitant (voir `LoginResult`).
   */
  @Public()
  @UseGuards(LoginThrottlerGuard)
  @Post('login')
  login(@Body(new ZodValidationPipe(loginSchema)) body: LoginDto): Promise<LoginResult> {
    return this.auth.login(body.username, body.password);
  }

  /**
   * Changement de tenant sans nouveau mot de passe : jeton de sélection (connexion) ou jeton de
   * tenant (changement en cours de session). Réponse identique à une connexion à un seul tenant.
   */
  @AllowTenantSelection()
  @Post('switch-tenant')
  @HttpCode(200)
  switchTenant(
    @Body(new ZodValidationPipe(switchTenantSchema)) body: SwitchTenantDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.auth.switchTenant(user, body.tenantId);
  }

  /** Tenants accessibles du compte (le sélecteur n'est affiché que s'il y en a au moins deux). */
  @AllowTenantSelection()
  @Get('tenants')
  tenants(@CurrentUser() user: AuthUser) {
    return this.auth.listTenants(user);
  }

  /** Ouvre la session d'exploitant d'un compte exploitant qui a aussi des appartenances. */
  @AllowTenantSelection()
  @Post('open-platform')
  @HttpCode(200)
  openPlatform(@CurrentUser() user: AuthUser) {
    return this.auth.openPlatform(user);
  }

  @Post('change-password')
  @HttpCode(200)
  async changePassword(
    @Body(new ZodValidationPipe(changePasswordSchema)) body: ChangePasswordDto,
    @CurrentUser() user: AuthUser,
  ) {
    await this.auth.changePassword(user, body.currentPassword, body.newPassword);
    return { changed: true };
  }

  /** Fiche complète du compte connecté (écran « Mon profil »). */
  @Get('profile')
  profile(@CurrentUser() user: AuthUser) {
    return this.auth.getProfile(user.userId);
  }

  /** Change la langue du compte connecte (jamais celle d'un autre : l'identifiant vient du jeton). */
  @Patch('profile/locale')
  updateLocale(
    @Body(new ZodValidationPipe(updateLocaleSchema)) body: UpdateLocaleDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.auth.updateLocale(user.userId, body.locale);
  }

  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.auth.me(user);
  }
}
