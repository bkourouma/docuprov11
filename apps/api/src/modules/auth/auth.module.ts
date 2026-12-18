import { type MiddlewareConsumer, Module, type NestModule, RequestMethod } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule, type JwtSignOptions } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ThrottlerModule } from '@nestjs/throttler';
import { AdminGuard } from './admin.guard';
import { AuthAccessService } from './auth-access.service';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtStrategy } from './jwt.strategy';
import { buildLoginThrottlers, readLoginThrottleSettings } from './login-throttle';
import { LoginThrottlerGuard } from './login-throttler.guard';
import { TenantAccessGuard } from './tenant-access.guard';
import { TenantContextMiddleware } from './tenant-context.middleware';

@Module({
  imports: [
    PassportModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('JWT_SECRET'),
        signOptions: {
          expiresIn: (config.get<string>('JWT_EXPIRES_IN') ?? '1d') as JwtSignOptions['expiresIn'],
        },
      }),
    }),
    // Limiteur de débit de la connexion : deux limites (adresse IP, identifiant) appliquées par
    // `LoginThrottlerGuard` sur `POST /auth/login` seulement. Aucun en-tête `X-RateLimit-*` :
    // la route n'annonce que `Retry-After`, une fois le seuil dépassé.
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        throttlers: buildLoginThrottlers(readLoginThrottleSettings((key) => config.get(key))),
        setHeaders: false,
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    AuthAccessService,
    JwtStrategy,
    AdminGuard,
    LoginThrottlerGuard,
    TenantContextMiddleware,
    // Garde global : traduit l'état d'accès (suspension, désactivation, époque de session) en
    // erreurs. Indépendant de l'ordre par rapport à `JwtAuthGuard` (voir `tenant-access.guard.ts`).
    { provide: APP_GUARD, useClass: TenantAccessGuard },
  ],
  exports: [AuthService, AdminGuard],
})
export class AuthModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    // Toutes les routes : le contexte tenant doit couvrir l'ensemble du pipeline de chaque requête.
    consumer
      .apply(TenantContextMiddleware)
      .forRoutes({ path: '{*splat}', method: RequestMethod.ALL });
  }
}
