import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule, type JwtSignOptions } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ThrottlerModule } from '@nestjs/throttler';
import { AdminGuard } from './admin.guard';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtStrategy } from './jwt.strategy';
import { buildLoginThrottlers, readLoginThrottleSettings } from './login-throttle';
import { LoginThrottlerGuard } from './login-throttler.guard';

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
  providers: [AuthService, JwtStrategy, AdminGuard, LoginThrottlerGuard],
  exports: [AuthService, AdminGuard],
})
export class AuthModule {}
