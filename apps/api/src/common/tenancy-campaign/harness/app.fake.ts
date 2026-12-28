// Application Nest de la campagne : les VRAIS modules métier, le VRAI client Prisma étendu (base
// jetable), le VRAI `TenantContextMiddleware`, `JwtAuthGuard`, `TenantAccessGuard` (via
// `AuthModule`) et, par contrôleur, `MenuPermissionGuard`. Seules les dépendances externes (files
// Redis, fournisseurs d'IA, messagerie, OCR) sont remplacées par des doublures minimales passées
// explicitement par l'appelant (`overrides`).
import 'reflect-metadata';
import { Global, Module, type INestApplication, type ModuleMetadata, type Provider, type Type } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { randomBytes } from 'node:crypto';
import request from 'supertest';
import type { Test as SuperTest } from 'supertest';
import type { Response as SuperAgentResponse } from 'superagent';
import { AllExceptionsFilter } from '../../all-exceptions.filter';
import { CommonModule } from '../../common.module';
import { I18nModule } from '../../../i18n/i18n.module';
import { AuditModule } from '../../../modules/audit/audit.module';
import { PlatformAuditModule } from '../../../modules/platform/platform-audit.module';
import { JwtAuthGuard } from '../../../modules/auth/jwt-auth.guard';
import type { JwtPayload } from '../../../modules/auth/auth.types';
import { AuthModule } from '../../../modules/auth/auth.module';
import { PRISMA_CLIENT_OPTIONS, PrismaService } from '../../../modules/prisma/prisma.service';
import type { SeedUser, TenantWorld } from './world.fake';

// Comme `main.ts` : les colonnes BigInt (taille des fichiers) doivent se sérialiser en JSON.
(BigInt.prototype as unknown as { toJSON: () => string }).toJSON = function () {
  return this.toString();
};

/** Doublure d'un fournisseur : remplace le provider de jeton `provide` par `useValue`. */
export interface CampaignOverride {
  provide: unknown;
  useValue: unknown;
}

export interface CampaignAppOptions {
  /** Base jetable (MT_TEST_DATABASE_URL). */
  databaseUrl: string;
  /** Dossier racine des fichiers (ARCHIVES_PATH) : un dossier temporaire, jamais le coffre réel. */
  archivesPath: string;
  /** Modules métier RÉELS à charger (ex. `DocumentsModule`). */
  modules?: NonNullable<ModuleMetadata['imports']>;
  controllers?: Type[];
  providers?: Provider[];
  /** Doublures des dépendances externes (files, IA, messagerie...). */
  overrides?: CampaignOverride[];
  /** Variables de configuration supplémentaires. */
  env?: Record<string, string>;
}

export interface CampaignRequest {
  get(path: string, token?: string): SuperTest;
  post(path: string, token?: string): SuperTest;
  put(path: string, token?: string): SuperTest;
  patch(path: string, token?: string): SuperTest;
  delete(path: string, token?: string): SuperTest;
}

export interface CampaignApp {
  app: INestApplication;
  /** Client HTTP (supertest) ; les chemins sont donnés SANS le préfixe `/api`. */
  http: CampaignRequest;
  prisma: PrismaService;
  /** Récupère un service/contrôleur réel de l'application (`strict: false`). */
  get<T>(token: Type<T> | string | symbol): T;
  /** Vrai JWT de session de tenant, signé comme `AuthService.tenantSession`. */
  tokenFor(tenant: TenantWorld, user: SeedUser): string;
  close(): Promise<void>;
}

const API_PREFIX = '/api';

export async function createCampaignApp(options: CampaignAppOptions): Promise<CampaignApp> {
  const jwtSecret = randomBytes(24).toString('hex');
  const config = {
    JWT_SECRET: jwtSecret,
    JWT_EXPIRES_IN: '1h',
    ARCHIVES_PATH: options.archivesPath,
    ...options.env,
  };

  @Global()
  @Module({
    providers: [{ provide: PRISMA_CLIENT_OPTIONS, useValue: { datasourceUrl: options.databaseUrl } }, PrismaService],
    exports: [PrismaService],
  })
  class CampaignPrismaModule {}

  let builder = Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true, load: [() => config] }),
      CampaignPrismaModule,
      CommonModule,
      I18nModule,
      AuditModule,
      PlatformAuditModule, // global en production : requis par le cycle de vie des tenants
      AuthModule,
      ...(options.modules ?? []),
    ],
    controllers: options.controllers ?? [],
    providers: [{ provide: APP_GUARD, useClass: JwtAuthGuard }, ...(options.providers ?? [])],
  });
  for (const o of options.overrides ?? []) {
    builder = builder.overrideProvider(o.provide as never).useValue(o.useValue);
  }
  const moduleRef = await builder.compile();
  const app = moduleRef.createNestApplication();
  app.setGlobalPrefix('api');
  app.useGlobalFilters(new AllExceptionsFilter());
  await app.init();

  const server = app.getHttpServer() as Parameters<typeof request>[0];
  const withAuth = (t: SuperTest, token?: string): SuperTest => (token ? t.set('Authorization', `Bearer ${token}`) : t);
  const http: CampaignRequest = {
    get: (p, t) => withAuth(request(server).get(`${API_PREFIX}${p}`), t),
    post: (p, t) => withAuth(request(server).post(`${API_PREFIX}${p}`), t),
    put: (p, t) => withAuth(request(server).put(`${API_PREFIX}${p}`), t),
    patch: (p, t) => withAuth(request(server).patch(`${API_PREFIX}${p}`), t),
    delete: (p, t) => withAuth(request(server).delete(`${API_PREFIX}${p}`), t),
  };

  const jwt = app.get(JwtService, { strict: false });
  const prisma = app.get(PrismaService, { strict: false });

  return {
    app,
    http,
    prisma,
    get: <T>(token: Type<T> | string | symbol) => app.get<T>(token as Type<T>, { strict: false }),
    tokenFor(tenant, user) {
      const payload: JwtPayload = {
        sub: user.userId,
        userId: user.userId,
        accountId: user.accountId,
        tenantId: tenant.tenantId,
        isOperator: false,
        username: user.username,
        isAdmin: user.isAdmin,
        userGroupId: user.userGroupId,
        fullName: user.fullName,
        ep: user.sessionEpoch,
        tep: tenant.sessionEpoch,
        aep: 0,
        typ: 'tenant',
      };
      return jwt.sign(payload);
    },
    close: () => app.close(),
  };
}

/**
 * Analyseur supertest : lit le corps en `Buffer` (téléchargements de fichiers, exports). À passer à
 * `.buffer(true).parse(binaryParser)` ; `responseBody` (assertions) décode les erreurs JSON.
 */
export function binaryParser(res: SuperAgentResponse, callback: (error: Error | null, body: unknown) => void): void {
  const chunks: Buffer[] = [];
  const stream = res as unknown as NodeJS.ReadableStream;
  stream.on('data', (chunk: Buffer | string) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
  stream.on('end', () => callback(null, Buffer.concat(chunks)));
}
