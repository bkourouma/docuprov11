import 'reflect-metadata';
import { Controller, Get, Global, type INestApplication, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { randomBytes } from 'node:crypto';
import request from 'supertest';
import { AllExceptionsFilter } from '../../common/all-exceptions.filter';
import { I18nModule } from '../../i18n/i18n.module';
import { PrismaService } from '../prisma/prisma.service';
import { invalidateAuthCache } from './auth-cache';
import { AuthModule } from './auth.module';
import { JwtAuthGuard } from './jwt-auth.guard';

/** État en base : compte 2, appartenance 4 du tenant 12. */
const account = { accountId: 2, isDisabled: false, isOperator: false, sessionEpoch: 0 };
const membership = { userId: 4, accountId: 2, tenantId: 12, isDisabled: false, sessionEpoch: 0 };
let accountRow: typeof account | null;
let membershipRow: typeof membership | null;

const prisma = {
  account: { findUnique: jest.fn(async () => accountRow) },
  appUser: {
    findFirst: jest.fn(async () =>
      membershipRow ? { ...membershipRow, tenant: { status: 'active', sessionEpoch: 0 } } : null,
    ),
  },
};

@Global()
@Module({ providers: [{ provide: PrismaService, useValue: prisma }], exports: [PrismaService] })
class FakePrismaModule {}

const reached = jest.fn();

@Controller('probe')
class ProbeController {
  @Get()
  probe() {
    reached();
    return { ok: true };
  }
}

/** Jeton signé réel, middleware, stratégie et gardes réels ; seule la base est simulée. */
describe('un jeton non expiré suit l’état actuel du compte et de l’appartenance', () => {
  let app: INestApplication;
  let token: string;

  beforeAll(async () => {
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
      ],
      controllers: [ProbeController],
      providers: [{ provide: APP_GUARD, useClass: JwtAuthGuard }],
    }).compile();
    app = ref.createNestApplication({ logger: false });
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();
    token = ref.get(JwtService, { strict: false }).sign({
      sub: 4,
      userId: 4,
      accountId: 2,
      tenantId: 12,
      isOperator: false,
      username: 'agent',
      isAdmin: true,
      userGroupId: null,
      ep: 0,
      tep: 0,
      aep: 0,
      typ: 'tenant',
    });
  });
  afterAll(() => app.close());

  beforeEach(async () => {
    accountRow = { ...account };
    membershipRow = { ...membership };
    invalidateAuthCache();
    // Le jeton est valable avant le changement d'état.
    await request(app.getHttpServer()).get('/probe').set('Authorization', `Bearer ${token}`).expect(200);
    invalidateAuthCache();
    reached.mockClear();
  });

  it.each<[string, () => void, number, string]>([
    ['compte désactivé', () => (accountRow = { ...account, isDisabled: true }), 401, 'ACCOUNT_DISABLED'],
    ['compte supprimé', () => (accountRow = null), 401, 'SESSION_REVOKED'],
    ['appartenance désactivée', () => (membershipRow = { ...membership, isDisabled: true }), 403, 'MEMBERSHIP_DISABLED'],
    ['appartenance supprimée', () => (membershipRow = null), 401, 'SESSION_REVOKED'],
    [
      'qualité d’administrateur changée (époque de session incrémentée)',
      () => (membershipRow = { ...membership, sessionEpoch: 1 }),
      401,
      'SESSION_REVOKED',
    ],
  ])('%s : refusé, handler non atteint', async (_case, change, status, errorCode) => {
    change();
    const res = await request(app.getHttpServer()).get('/probe').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(status);
    expect(res.body.errorCode).toBe(errorCode);
    expect(reached).not.toHaveBeenCalled();
  });
});
