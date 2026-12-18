import 'reflect-metadata';
import { Global, type INestApplication, Module, UnauthorizedException } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AllExceptionsFilter } from '../../common/all-exceptions.filter';
import { I18nModule } from '../../i18n/i18n.module';
import { PrismaService } from '../prisma/prisma.service';
import { AuthModule } from './auth.module';
import { AuthService, type LoginResult } from './auth.service';
import { LOGIN_THROTTLED_MESSAGE } from './login-throttle';

/** `AuthController` et `AuthService` attendent `PrismaService` : aucun accès à la base ici. */
@Global()
@Module({ providers: [{ provide: PrismaService, useValue: {} }], exports: [PrismaService] })
class FakePrismaModule {}

const OK: LoginResult = {
  accessToken: 'jeton',
  mustChangePwd: false,
  isAdmin: false,
  tenant: { tenantId: 1, name: 'Organisation', slug: 'organisation' },
};

/** Horloge du compteur (`Date.now`), avancée à la main : aucun test n'attend réellement. */
let now = 0;

interface Booted {
  app: INestApplication;
  /** Appels reçus par le service : un essai refusé par le limiteur n'y arrive jamais. */
  login: jest.Mock<Promise<LoginResult>, [string, string]>;
}

/**
 * Le VRAI `AuthModule` (contrôleur, garde, `ThrottlerModule` configuré depuis `ConfigService`) ;
 * seul `AuthService` est remplacé : « refuse » échoue comme de mauvais identifiants.
 */
async function boot(env: Record<string, string | number> = {}): Promise<Booted> {
  const login = jest.fn(async (username: string, _password: string): Promise<LoginResult> => {
    if (username.startsWith('refuse')) throw new UnauthorizedException('Identifiants invalides');
    return OK;
  });
  const ref = await Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({
        isGlobal: true,
        ignoreEnvFile: true,
        load: [() => ({ JWT_SECRET: 's'.repeat(32), ...env })],
      }),
      FakePrismaModule,
      I18nModule,
      AuthModule,
    ],
  })
    .overrideProvider(AuthService)
    .useValue({ login })
    .compile();
  const app = ref.createNestApplication();
  app.useGlobalFilters(new AllExceptionsFilter());
  await app.init();
  return { app, login };
}

describe('POST /auth/login — limiteur de débit (AuthModule réel)', () => {
  let app: INestApplication;
  let login: Booted['login'];

  const attempt = (username: unknown, headers: Record<string, string> = {}) => {
    let req = request(app.getHttpServer()).post('/auth/login');
    for (const [name, value] of Object.entries(headers)) req = req.set(name, value);
    return req.send({ username, password: 'secret' });
  };

  async function start(env: Record<string, string | number> = {}): Promise<void> {
    ({ app, login } = await boot(env));
  }

  beforeEach(() => {
    now = 1_800_000_000_000;
    jest.spyOn(Date, 'now').mockImplementation(() => now);
  });
  afterEach(async () => {
    await app?.close();
    jest.restoreAllMocks();
  });

  describe('limite par identifiant', () => {
    beforeEach(() =>
      start({ AUTH_LOGIN_ID_LIMIT: 3, AUTH_LOGIN_ID_WINDOW_SECONDS: 900, AUTH_LOGIN_IP_LIMIT: 0 }),
    );

    it('laisse passer jusqu’au seuil, puis 429 avec Retry-After et le corps d’erreur habituel', async () => {
      for (let i = 0; i < 3; i++) {
        const ok = await attempt('alice');
        expect(ok.status).toBe(201);
        expect(ok.body).toEqual(OK);
        expect(ok.headers['retry-after']).toBeUndefined();
      }
      const blocked = await attempt('alice');
      expect(blocked.status).toBe(429);
      expect(blocked.body).toEqual({ code: 429, message: LOGIN_THROTTLED_MESSAGE });
      expect(blocked.headers['retry-after']).toBe('900');
      // Le service n'a jamais vu l'essai refusé : ni recherche du compte, ni comparaison.
      expect(login).toHaveBeenCalledTimes(3);
    });

    it('429 traduit selon Accept-Language ; français inchangé sans en-tête', async () => {
      for (let i = 0; i < 3; i++) await attempt('alice');
      const en = await attempt('alice', { 'Accept-Language': 'en' });
      expect(en.status).toBe(429);
      expect(en.body).toEqual({ code: 429, message: 'Too many sign-in attempts. Please try again later.' });
      expect(en.headers['retry-after']).toBe('900');
      const es = await attempt('alice', { 'Accept-Language': 'es-ES,es;q=0.9' });
      expect(es.body.message).toBe('Demasiados intentos de inicio de sesión. Inténtelo de nuevo más tarde.');
      const fr = await attempt('alice');
      expect(fr.body).toEqual({ code: 429, message: LOGIN_THROTTLED_MESSAGE });
    });

    it('n’annonce rien d’autre que Retry-After', async () => {
      const ok = await attempt('alice');
      const names = (res: { headers: Record<string, string> }) =>
        Object.keys(res.headers).join(' ').toLowerCase();
      expect(names(ok)).not.toMatch(/ratelimit|retry-after/);
      for (let i = 0; i < 2; i++) await attempt('alice');
      const blocked = await attempt('alice');
      expect(names(blocked)).not.toMatch(/ratelimit|retry-after-/);
    });

    it('compte les essais refusés (401) et ne les confond pas avec le 429', async () => {
      for (let i = 0; i < 3; i++) {
        const refused = await attempt('refuse');
        expect(refused.status).toBe(401);
        expect(refused.body).toEqual({ code: 401, message: 'Identifiants invalides' });
      }
      const blocked = await attempt('refuse');
      expect(blocked.status).toBe(429);
      expect(blocked.body.message).toBe(LOGIN_THROTTLED_MESSAGE);
    });

    it('un seul compteur pour toutes les écritures du même identifiant', async () => {
      expect((await attempt('alice')).status).toBe(201);
      expect((await attempt('  ALICE ')).status).toBe(201);
      expect((await attempt('Alice\t')).status).toBe(201);
      expect((await attempt('aLiCe')).status).toBe(429);
    });

    it('un autre identifiant, depuis la même adresse, n’est pas touché', async () => {
      for (let i = 0; i < 4; i++) await attempt('alice');
      expect((await attempt('alice')).status).toBe(429);
      expect((await attempt('bob')).status).toBe(201);
    });

    it('le même identifiant est bloqué quelle que soit l’adresse d’où il est essayé', async () => {
      await app.close();
      await start({ AUTH_LOGIN_ID_LIMIT: 3, AUTH_LOGIN_IP_LIMIT: 100, AUTH_LOGIN_TRUST_PROXY: 1 });
      for (let i = 0; i < 3; i++) {
        expect((await attempt('alice', { 'X-Forwarded-For': `203.0.113.${i + 1}` })).status).toBe(
          201,
        );
      }
      expect((await attempt('alice', { 'X-Forwarded-For': '203.0.113.99' })).status).toBe(429);
    });

    it('rouvre après le blocage ; Retry-After décroît entre-temps ; insister ne le prolonge pas', async () => {
      for (let i = 0; i < 3; i++) await attempt('alice');
      expect((await attempt('alice')).headers['retry-after']).toBe('900');
      now += 600_000;
      const later = await attempt('alice');
      expect(later.status).toBe(429);
      expect(later.headers['retry-after']).toBe('300');
      now += 299_000;
      expect((await attempt('alice')).headers['retry-after']).toBe('1');
      now += 1_000;
      expect((await attempt('alice')).status).toBe(201);
    });

    it('les essais sortent de la fenêtre un par un (pas de remise à zéro en bloc)', async () => {
      expect((await attempt('alice')).status).toBe(201);
      now += 500_000;
      expect((await attempt('alice')).status).toBe(201);
      expect((await attempt('alice')).status).toBe(201);
      // Le premier essai a plus de 900 s : il ne compte plus, un essai redevient possible.
      now += 401_000;
      expect((await attempt('alice')).status).toBe(201);
      expect((await attempt('alice')).status).toBe(429);
    });

    it('corps sans identifiant : 400 de la validation, sans compteur par identifiant', async () => {
      for (let i = 0; i < 5; i++) {
        const res = await request(app.getHttpServer()).post('/auth/login').send({ password: 'x' });
        expect(res.status).toBe(400);
      }
      for (const username of ['', '   ', 42, null, ['alice']]) {
        expect((await attempt(username)).status).toBe(400);
      }
      expect(login).not.toHaveBeenCalled();
      expect((await attempt('alice')).status).toBe(201);
    });
  });

  describe('limite par adresse IP', () => {
    it('bloque l’adresse au-delà du seuil, quel que soit l’identifiant essayé', async () => {
      await start({
        AUTH_LOGIN_IP_LIMIT: 4,
        AUTH_LOGIN_IP_WINDOW_SECONDS: 60,
        AUTH_LOGIN_ID_LIMIT: 0,
      });
      for (let i = 0; i < 4; i++) expect((await attempt(`compte${i}`)).status).toBe(201);
      const blocked = await attempt('compte-suivant');
      expect(blocked.status).toBe(429);
      expect(blocked.body).toEqual({ code: 429, message: LOGIN_THROTTLED_MESSAGE });
      expect(blocked.headers['retry-after']).toBe('60');
      expect(login).toHaveBeenCalledTimes(4);
      now += 60_000;
      expect((await attempt('compte-suivant')).status).toBe(201);
    });

    it('compte aussi les corps invalides (400)', async () => {
      await start({ AUTH_LOGIN_IP_LIMIT: 2, AUTH_LOGIN_ID_LIMIT: 0 });
      expect((await attempt('')).status).toBe(400);
      expect((await attempt('')).status).toBe(400);
      expect((await attempt('alice')).status).toBe(429);
    });

    it('sans proxy de confiance, un X-Forwarded-For forgé ne change pas de compteur', async () => {
      await start({ AUTH_LOGIN_IP_LIMIT: 2, AUTH_LOGIN_ID_LIMIT: 0 });
      expect((await attempt('a', { 'X-Forwarded-For': '203.0.113.1' })).status).toBe(201);
      expect((await attempt('b', { 'X-Forwarded-For': '203.0.113.2' })).status).toBe(201);
      expect((await attempt('c', { 'X-Forwarded-For': '203.0.113.3' })).status).toBe(429);
    });

    it('avec un proxy de confiance, chaque client a son compteur', async () => {
      await start({ AUTH_LOGIN_IP_LIMIT: 2, AUTH_LOGIN_ID_LIMIT: 0, AUTH_LOGIN_TRUST_PROXY: 1 });
      const client1 = { 'X-Forwarded-For': '203.0.113.1' };
      const client2 = { 'X-Forwarded-For': '198.51.100.9, 203.0.113.2' };
      expect((await attempt('a', client1)).status).toBe(201);
      expect((await attempt('b', client1)).status).toBe(201);
      expect((await attempt('c', client1)).status).toBe(429);
      expect((await attempt('c', client2)).status).toBe(201);
      // Ce que le client écrit à gauche de l'entrée du proxy ne le fait pas changer de compteur.
      expect((await attempt('d', { 'X-Forwarded-For': '192.0.2.200, 203.0.113.1' })).status).toBe(
        429,
      );
    });
  });

  describe('les deux limites ensemble', () => {
    it('la première atteinte répond 429 ; Retry-After est celui de la limite qui bloque', async () => {
      await start({
        AUTH_LOGIN_IP_LIMIT: 5,
        AUTH_LOGIN_IP_WINDOW_SECONDS: 60,
        AUTH_LOGIN_ID_LIMIT: 2,
        AUTH_LOGIN_ID_WINDOW_SECONDS: 900,
      });
      expect((await attempt('alice')).status).toBe(201);
      expect((await attempt('alice')).status).toBe(201);
      const byIdentifier = await attempt('alice');
      expect(byIdentifier.status).toBe(429);
      expect(byIdentifier.headers['retry-after']).toBe('900');
      expect((await attempt('bob')).status).toBe(201);
      expect((await attempt('carla')).status).toBe(201);
      const byIp = await attempt('dina');
      expect(byIp.status).toBe(429);
      expect(byIp.headers['retry-after']).toBe('60');
    });
  });

  describe('réglages', () => {
    it('valeurs par défaut quand rien n’est configuré : 10 essais par identifiant', async () => {
      await start();
      for (let i = 0; i < 10; i++) expect((await attempt('alice')).status).toBe(201);
      const blocked = await attempt('alice');
      expect(blocked.status).toBe(429);
      expect(blocked.headers['retry-after']).toBe('900');
    });

    it('valeurs par défaut : 30 essais par minute et par adresse', async () => {
      await start();
      for (let i = 0; i < 30; i++) expect((await attempt(`compte${i}`)).status).toBe(201);
      const blocked = await attempt('compte30');
      expect(blocked.status).toBe(429);
      expect(blocked.headers['retry-after']).toBe('60');
    });

    it('les deux limites à 0 : aucune limite', async () => {
      await start({ AUTH_LOGIN_IP_LIMIT: 0, AUTH_LOGIN_ID_LIMIT: 0 });
      for (let i = 0; i < 40; i++) expect((await attempt('alice')).status).toBe(201);
    });
  });

  it('les autres routes d’authentification ne sont pas limitées', async () => {
    await start({ AUTH_LOGIN_IP_LIMIT: 1, AUTH_LOGIN_ID_LIMIT: 1 });
    expect((await attempt('alice')).status).toBe(201);
    expect((await attempt('alice')).status).toBe(429);
    // Sans garde JWT global dans ce module de test, la route répond : elle n'est donc pas limitée.
    for (let i = 0; i < 3; i++) {
      const res = await request(app.getHttpServer()).post('/auth/change-password').send({});
      expect(res.status).not.toBe(429);
    }
  });
});
