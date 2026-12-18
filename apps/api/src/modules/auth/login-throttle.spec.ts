import { validateEnv } from '../../config/env';
import {
  buildLoginThrottlers,
  LOGIN_THROTTLE_DEFAULTS,
  LOGIN_THROTTLE_IDENTIFIER,
  LOGIN_THROTTLE_IP,
  loginClientAddress,
  loginIdentifier,
  type LoginThrottleSettings,
  readLoginThrottleSettings,
} from './login-throttle';

const settingsFrom = (env: Record<string, unknown>): LoginThrottleSettings =>
  readLoginThrottleSettings((key) => env[key]);

describe('readLoginThrottleSettings', () => {
  it('sans variable : les valeurs par défaut', () => {
    expect(settingsFrom({})).toEqual({
      ipLimit: 30,
      ipWindowSeconds: 60,
      identifierLimit: 10,
      identifierWindowSeconds: 900,
      trustProxy: 0,
    });
    expect(settingsFrom({})).toEqual({ ...LOGIN_THROTTLE_DEFAULTS });
  });

  it('lit des nombres comme des chaînes', () => {
    expect(
      settingsFrom({
        AUTH_LOGIN_IP_LIMIT: '100',
        AUTH_LOGIN_IP_WINDOW_SECONDS: 120,
        AUTH_LOGIN_ID_LIMIT: ' 5 ',
        AUTH_LOGIN_ID_WINDOW_SECONDS: '600',
        AUTH_LOGIN_TRUST_PROXY: '2',
      }),
    ).toEqual({
      ipLimit: 100,
      ipWindowSeconds: 120,
      identifierLimit: 5,
      identifierWindowSeconds: 600,
      trustProxy: 2,
    });
  });

  it('0 désactive une limite, mais jamais une fenêtre', () => {
    const s = settingsFrom({
      AUTH_LOGIN_IP_LIMIT: '0',
      AUTH_LOGIN_ID_LIMIT: 0,
      AUTH_LOGIN_IP_WINDOW_SECONDS: '0',
      AUTH_LOGIN_ID_WINDOW_SECONDS: 0,
    });
    expect(s.ipLimit).toBe(0);
    expect(s.identifierLimit).toBe(0);
    expect(s.ipWindowSeconds).toBe(60);
    expect(s.identifierWindowSeconds).toBe(900);
  });

  it.each(['', '  ', 'abc', '-1', '1.5', '1e3', '9999999', null, undefined, {}, true])(
    'valeur invalide (%j) : le défaut, jamais « sans limite »',
    (bad) => {
      const s = settingsFrom({
        AUTH_LOGIN_IP_LIMIT: bad,
        AUTH_LOGIN_IP_WINDOW_SECONDS: bad,
        AUTH_LOGIN_ID_LIMIT: bad,
        AUTH_LOGIN_ID_WINDOW_SECONDS: bad,
        AUTH_LOGIN_TRUST_PROXY: bad,
      });
      expect(s).toEqual({ ...LOGIN_THROTTLE_DEFAULTS });
    },
  );

  it('hors bornes : le défaut', () => {
    const s = settingsFrom({
      AUTH_LOGIN_IP_LIMIT: '100001',
      AUTH_LOGIN_ID_WINDOW_SECONDS: '86401',
      AUTH_LOGIN_TRUST_PROXY: '11',
    });
    expect(s.ipLimit).toBe(30);
    expect(s.identifierWindowSeconds).toBe(900);
    expect(s.trustProxy).toBe(0);
  });
});

describe('validateEnv — variables AUTH_LOGIN_*', () => {
  const base = {
    DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
    REDIS_URL: 'redis://127.0.0.1:6379',
    ARCHIVES_PATH: 'archives',
    JWT_SECRET: 's'.repeat(32),
  };

  it('absentes ou vides : valeurs par défaut', () => {
    for (const env of [base, { ...base, AUTH_LOGIN_IP_LIMIT: '', AUTH_LOGIN_TRUST_PROXY: '' }]) {
      const parsed = validateEnv(env);
      expect(parsed.AUTH_LOGIN_IP_LIMIT).toBe(30);
      expect(parsed.AUTH_LOGIN_IP_WINDOW_SECONDS).toBe(60);
      expect(parsed.AUTH_LOGIN_ID_LIMIT).toBe(10);
      expect(parsed.AUTH_LOGIN_ID_WINDOW_SECONDS).toBe(900);
      expect(parsed.AUTH_LOGIN_TRUST_PROXY).toBe(0);
    }
  });

  it('valeurs fournies : converties en nombres, 0 accepté pour une limite', () => {
    const parsed = validateEnv({
      ...base,
      AUTH_LOGIN_IP_LIMIT: '0',
      AUTH_LOGIN_ID_LIMIT: '5',
      AUTH_LOGIN_ID_WINDOW_SECONDS: '300',
      AUTH_LOGIN_TRUST_PROXY: '1',
    });
    expect(parsed.AUTH_LOGIN_IP_LIMIT).toBe(0);
    expect(parsed.AUTH_LOGIN_ID_LIMIT).toBe(5);
    expect(parsed.AUTH_LOGIN_ID_WINDOW_SECONDS).toBe(300);
    expect(parsed.AUTH_LOGIN_TRUST_PROXY).toBe(1);
  });

  it.each([
    ['AUTH_LOGIN_IP_LIMIT', '-1'],
    ['AUTH_LOGIN_IP_LIMIT', 'beaucoup'],
    ['AUTH_LOGIN_ID_LIMIT', '2.5'],
    ['AUTH_LOGIN_IP_WINDOW_SECONDS', '0'],
    ['AUTH_LOGIN_ID_WINDOW_SECONDS', '86401'],
    ['AUTH_LOGIN_TRUST_PROXY', '11'],
  ])('%s=%s : démarrage refusé', (name, value) => {
    expect(() => validateEnv({ ...base, [name]: value })).toThrow(name);
  });
});

describe('loginIdentifier', () => {
  it('ramène les écritures d’un même identifiant à une seule forme', () => {
    expect(loginIdentifier({ username: 'Agent.Archives' })).toBe('agent.archives');
    expect(loginIdentifier({ username: '  agent.archives\t\n' })).toBe('agent.archives');
    expect(loginIdentifier({ username: 'AGENT.ARCHIVES' })).toBe('agent.archives');
    // Espace insécable de bord et lettres « pleine chasse » (forme de compatibilité).
    expect(loginIdentifier({ username: ' ａｄｍｉｎ ' })).toBe('admin');
    // « é » précomposé ou décomposé.
    expect(loginIdentifier({ username: 'Amélie' })).toBe(loginIdentifier({ username: 'Amélie' }));
  });

  it.each([
    undefined,
    null,
    'admin',
    42,
    [],
    {},
    { username: 42 },
    { username: null },
    { username: '' },
    { username: '   ' },
    { username: ['admin'] },
  ])('sans identifiant exploitable (%j) : null', (body) => {
    expect(loginIdentifier(body)).toBeNull();
  });
});

describe('loginClientAddress', () => {
  const req = (remoteAddress: string | undefined, forwardedFor?: string | string[]) => ({
    socket: { remoteAddress },
    headers: forwardedFor === undefined ? {} : { 'x-forwarded-for': forwardedFor },
  });

  it('sans proxy de confiance : l’adresse du socket, X-Forwarded-For ignoré', () => {
    expect(loginClientAddress(req('::ffff:192.0.2.10', '203.0.113.7'), 0)).toBe('192.0.2.10');
    expect(loginClientAddress(req('192.0.2.10'), 0)).toBe('192.0.2.10');
  });

  it('avec un proxy de confiance : l’entrée qu’il a ajoutée, jamais ce qui est à sa gauche', () => {
    expect(loginClientAddress(req('10.0.0.2', '203.0.113.7'), 1)).toBe('203.0.113.7');
    expect(loginClientAddress(req('10.0.0.2', '198.51.100.1, 203.0.113.7'), 1)).toBe('203.0.113.7');
    expect(loginClientAddress(req('10.0.0.2', '198.51.100.1, 203.0.113.7, 10.0.0.1'), 2)).toBe(
      '203.0.113.7',
    );
  });

  it('chaîne plus courte que prévu ou entrée invalide : l’adresse du socket', () => {
    expect(loginClientAddress(req('10.0.0.2', '203.0.113.7'), 2)).toBe('10.0.0.2');
    expect(loginClientAddress(req('10.0.0.2', 'pas-une-adresse'), 1)).toBe('10.0.0.2');
    expect(loginClientAddress(req('10.0.0.2'), 1)).toBe('10.0.0.2');
  });

  it('IPv6 : regroupée par sous-réseau /64', () => {
    const a = loginClientAddress(req('2001:db8:1:2:aaaa:bbbb:cccc:dddd'), 0);
    const b = loginClientAddress(req('2001:DB8:1:2::1'), 0);
    expect(a).toBe('2001:db8:1:2::/64');
    expect(b).toBe(a);
    expect(loginClientAddress(req('2001:db8:1:3::1'), 0)).not.toBe(a);
    expect(loginClientAddress(req('::1'), 0)).toBe('::1');
  });

  it('adresse du socket inconnue : une valeur stable, pas d’exception', () => {
    expect(loginClientAddress(req(undefined), 0)).toBe('inconnue');
    expect(loginClientAddress({}, 0)).toBe('inconnue');
    expect(loginClientAddress({ ip: '192.0.2.44' }, 0)).toBe('192.0.2.44');
  });
});

describe('buildLoginThrottlers', () => {
  const settings: LoginThrottleSettings = { ...LOGIN_THROTTLE_DEFAULTS };

  it('deux limites nommées, fenêtres en millisecondes', () => {
    const throttlers = buildLoginThrottlers(settings);
    expect(throttlers.map((t) => [t.name, t.limit, t.ttl])).toEqual([
      [LOGIN_THROTTLE_IP, 30, 60_000],
      [LOGIN_THROTTLE_IDENTIFIER, 10, 900_000],
    ]);
  });

  it('une limite à 0 est omise', () => {
    expect(buildLoginThrottlers({ ...settings, ipLimit: 0 }).map((t) => t.name)).toEqual([
      LOGIN_THROTTLE_IDENTIFIER,
    ]);
    expect(buildLoginThrottlers({ ...settings, identifierLimit: 0 }).map((t) => t.name)).toEqual([
      LOGIN_THROTTLE_IP,
    ]);
    expect(buildLoginThrottlers({ ...settings, ipLimit: 0, identifierLimit: 0 })).toEqual([]);
  });
});

describe('cohérence du compteur par identifiant avec la recherche du compte', () => {
  it('Jean@X.com, " jean@x.com " et JEAN@X.COM partagent le même compteur', () => {
    const keys = ['Jean@X.com', ' jean@x.com ', 'JEAN@X.COM'].map((username) => loginIdentifier({ username }));
    expect(new Set(keys).size).toBe(1);
    expect(keys[0]).toBe('jean@x.com');
  });

  it('un identifiant libre et sa variante de casse partagent le compteur (plus strict que la recherche, exacte)', () => {
    expect(loginIdentifier({ username: 'JDoe' })).toBe(loginIdentifier({ username: 'jdoe' }));
  });

  it('les jokers ne sont jamais retirés : « a_c » et « abc » ont des compteurs distincts', () => {
    expect(loginIdentifier({ username: 'a_c' })).not.toBe(loginIdentifier({ username: 'abc' }));
  });
});
