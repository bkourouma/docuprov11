import 'reflect-metadata';
import { getTenantContext } from '@archivage/db';
import {
  type CallHandler,
  type CanActivate,
  Controller,
  Get,
  Global,
  type INestApplication,
  Injectable,
  type NestInterceptor,
  Module,
} from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { randomBytes } from 'node:crypto';
import request from 'supertest';
import { AllExceptionsFilter } from '../../common/all-exceptions.filter';
import { I18nModule } from '../../i18n/i18n.module';
import { PrismaService } from '../prisma/prisma.service';
import { AuthAccessService } from './auth-access.service';
import { AuthModule } from './auth.module';
import type { TenantAccess } from './tenant-access';

const seen: Record<string, number | undefined> = {};
const tick = () => new Promise((resolve) => setTimeout(resolve, 2));

/** Garde d'un « autre module » : interroge la base APRÈS une attente, comme `MenuPermissionGuard`. */
@Injectable()
class SlowOtherModuleGuard implements CanActivate {
  async canActivate(): Promise<boolean> {
    await tick();
    seen.guard = getTenantContext()?.tenantId;
    return true;
  }
}

@Injectable()
class ProbeInterceptor implements NestInterceptor {
  async intercept(_ctx: unknown, next: CallHandler) {
    await tick();
    seen.interceptor = getTenantContext()?.tenantId;
    return next.handle();
  }
}

@Controller('probe')
class ProbeController {
  @Get()
  async probe() {
    await tick();
    seen.handler = getTenantContext()?.tenantId;
    return { ok: true };
  }
}

@Global()
@Module({ providers: [{ provide: PrismaService, useValue: {} }], exports: [PrismaService] })
class FakePrismaModule {}

@Module({
  controllers: [ProbeController],
  providers: [
    { provide: APP_GUARD, useClass: SlowOtherModuleGuard },
    { provide: APP_INTERCEPTOR, useClass: ProbeInterceptor },
  ],
})
class ProbeModule {}

describe('contexte tenant sur tout le pipeline (AuthModule réel)', () => {
  let app: INestApplication;
  let access: TenantAccess;

  beforeEach(async () => {
    for (const key of Object.keys(seen)) delete seen[key];
    const ref = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [() => ({ JWT_SECRET: randomBytes(24).toString('hex') })],
        }),
        FakePrismaModule,
        I18nModule,
        AuthModule,
        ProbeModule,
      ],
    })
      .overrideProvider(AuthAccessService)
      .useValue({ resolve: async () => access })
      .compile();
    app = ref.createNestApplication();
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();
  });
  afterEach(() => app.close());

  it('garde d’un autre module, intercepteur et handler voient le tenant, même après des attentes', async () => {
    access = { state: 'ok', source: 'jwt', tokenType: 'tenant', tenantId: 12, userId: 4, accountId: 2 };
    await request(app.getHttpServer()).get('/probe').expect(200);
    expect(seen).toEqual({ guard: 12, interceptor: 12, handler: 12 });
  });

  it('tenant suspendu : 403 TENANT_SUSPENDED avec le message dédié, handler jamais atteint', async () => {
    access = { state: 'tenant_suspended', source: 'jwt', tokenType: 'tenant', tenantId: 12, userId: 4, accountId: 2 };
    const res = await request(app.getHttpServer()).get('/probe').expect(403);
    expect(res.body).toMatchObject({
      code: 403,
      errorCode: 'TENANT_SUSPENDED',
      message: "L'accès de votre organisation est suspendu.",
    });
    expect(seen.handler).toBeUndefined();
  });
});
