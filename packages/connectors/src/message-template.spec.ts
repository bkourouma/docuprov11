import { randomBytes } from 'node:crypto';
import {
  CredentialsCryptoError,
  OAuthConfigError,
  OAuthFlowError,
  decryptCredentials,
  fillTemplate,
  getProviderConfig,
  loadKeyRing,
  resolveCredentialsRef,
  exchangeAuthorizationCode,
  assertRedirectUriAllowed,
  type OAuthHttpClient,
  type OAuthHttpResponse,
} from './index';

const b64 = (n = 32): string => randomBytes(n).toString('base64');

function thrown(fn: () => unknown): Error & { template: string; vars?: Record<string, unknown> } {
  try {
    fn();
  } catch (e) {
    return e as never;
  }
  throw new Error('aucune erreur levée');
}

describe('fillTemplate', () => {
  it('remplace en une passe, laisse les noms inconnus, ne ré-interprète pas les valeurs', () => {
    expect(fillTemplate('a {x} b {y}', { x: '{y}', y: 3 })).toBe('a {y} b 3');
    expect(fillTemplate('a {z}', { x: '1' })).toBe('a {z}');
    expect(fillTemplate('a {x}')).toBe('a {x}');
    expect(fillTemplate('a {toString}', { x: '1' })).toBe('a {toString}');
  });
});

describe('erreurs à modèle', () => {
  it('statique : template = message, sans vars', () => {
    const e = new CredentialsCryptoError('Texte fixe');
    expect(e.template).toBe('Texte fixe');
    expect(e.message).toBe('Texte fixe');
    expect(e.vars).toBeUndefined();
    const f = new OAuthFlowError('Autre', 'state_invalid');
    expect(f.template).toBe('Autre');
    expect(f.code).toBe('state_invalid');
    expect(new OAuthConfigError('Fournisseur OAuth inconnu.').template).toBe('Fournisseur OAuth inconnu.');
  });

  it('crypto : clé mal encodée / taille / entrée précédente', () => {
    let e = thrown(() => loadKeyRing({ GED_CONNECTOR_KEY: '***' }));
    expect(e.template).toBe(
      'GED_CONNECTOR_KEY : la clé doit être encodée en base64 standard (ex. « openssl rand -base64 32 »)',
    );
    expect(e.message).toBe(
      'GED_CONNECTOR_KEY : la clé doit être encodée en base64 standard (ex. « openssl rand -base64 32 »)',
    );
    e = thrown(() => loadKeyRing({ GED_CONNECTOR_KEY: b64(16) }));
    expect(e.message).toBe('GED_CONNECTOR_KEY : la clé doit faire exactement 32 octets (AES-256)');
    expect(e.vars).toEqual({ bytes: 32 });
    e = thrown(() => loadKeyRing({ GED_CONNECTOR_KEY: b64(), GED_CONNECTOR_KEY_PREVIOUS: `a:${b64()},sansdeuxpoints` }));
    expect(e.message).toBe(
      'GED_CONNECTOR_KEY_PREVIOUS (entrée n° 2) : format attendu « identifiant:clé_base64 »',
    );
    expect(e.vars).toEqual({ n: 2 });
    e = thrown(() => loadKeyRing({ GED_CONNECTOR_KEY: b64(), GED_CONNECTOR_KEY_PREVIOUS: `a:${b64()},a:${b64()}` }));
    expect(e.message).toBe('GED_CONNECTOR_KEY_PREVIOUS (entrée n° 2) : identifiant de clé en double');
    e = thrown(() => loadKeyRing({ GED_CONNECTOR_KEY: b64(), GED_CONNECTOR_KEY_PREVIOUS: `a b:${b64()}` }));
    expect(e.message).toBe(
      'GED_CONNECTOR_KEY_PREVIOUS (entrée n° 1) : identifiant invalide (1 à 50 caractères parmi lettres, chiffres, « _ » et « - »)',
    );
    e = thrown(() => loadKeyRing({ GED_CONNECTOR_KEY: b64(), GED_CONNECTOR_KEY_PREVIOUS: `a:${b64(8)}` }));
    expect(e.message).toBe(
      'GED_CONNECTOR_KEY_PREVIOUS (entrée n° 1) : la clé doit faire exactement 32 octets (AES-256)',
    );
  });

  it('crypto : références d’identifiants', () => {
    let e = thrown(() => resolveCredentialsRef('GED_CONNECTOR_SECRET_X', {}));
    expect(e.template).toBe('Variable d’environnement {ref} absente ou vide');
    expect(e.vars).toEqual({ ref: 'GED_CONNECTOR_SECRET_X' });
    expect(e.message).toBe('Variable d’environnement GED_CONNECTOR_SECRET_X absente ou vide');
    e = thrown(() => resolveCredentialsRef('GED_CONNECTOR_SECRET_X', { GED_CONNECTOR_SECRET_X: 'pas du json' }));
    expect(e.message).toBe(
      'Variable d’environnement GED_CONNECTOR_SECRET_X : JSON invalide (objet « nom → valeur » attendu)',
    );
    e = thrown(() => resolveCredentialsRef('GED_CONNECTOR_SECRET_X', { GED_CONNECTOR_SECRET_X: '[1]' }));
    expect(e.template).toBe('Variable d’environnement {ref} : objet « nom → valeur » attendu');
    expect(e.message).toBe(
      'Variable d’environnement GED_CONNECTOR_SECRET_X : objet « nom → valeur » attendu',
    );
    e = thrown(() => resolveCredentialsRef('GED_CONNECTOR_SECRET_X', { GED_CONNECTOR_SECRET_X: '{"a":1}' }));
    expect(e.message).toBe(
      'Variable d’environnement GED_CONNECTOR_SECRET_X : toutes les valeurs doivent être des chaînes',
    );
    e = thrown(() => resolveCredentialsRef('GED_CONNECTOR_SECRET_X', { GED_CONNECTOR_SECRET_X: '{"__proto__":"a"}' }));
    expect(e.message).toBe('Variable d’environnement GED_CONNECTOR_SECRET_X : nom de champ interdit');
    e = thrown(() => decryptCredentials('x', null, { activeKeyId: 'k1', keys: {} }));
    expect(e.message).toBe('Identifiant de clé de chiffrement manquant ou invalide');
  });

  it('oauth : configuration, liste des variables manquantes en chaîne brute', () => {
    let e = thrown(() => getProviderConfig('google', { GED_GOOGLE_CLIENT_ID: 'x' }));
    expect(e).toBeInstanceOf(OAuthConfigError);
    expect(e.template).toBe(
      'Fournisseur Google non configuré : variable(s) d’environnement manquante(s) {missing}.',
    );
    expect(e.vars).toEqual({ missing: 'GED_GOOGLE_CLIENT_SECRET' });
    expect(e.message).toBe(
      'Fournisseur Google non configuré : variable(s) d’environnement manquante(s) GED_GOOGLE_CLIENT_SECRET.',
    );
    e = thrown(() => getProviderConfig('microsoft', {}));
    expect(e.message).toBe(
      'Fournisseur Microsoft non configuré : variable(s) d’environnement manquante(s) GED_MS_CLIENT_ID, GED_MS_CLIENT_SECRET, GED_MS_TENANT.',
    );
  });

  it('oauth : flux statique (URI non autorisée)', () => {
    const e = thrown(() => assertRedirectUriAllowed('https://a.example/x', []));
    expect(e.template).toBe(e.message);
    expect(e.vars).toBeUndefined();
  });

  it('oauth : échange du code, variantes dynamiques', async () => {
    const env = { GED_GOOGLE_CLIENT_ID: 'id', GED_GOOGLE_CLIENT_SECRET: 'TEST-secret-xxxxxxxx' };
    const base = {
      env,
      provider: 'google' as const,
      redirectUri: 'https://docupro.example.com/ged/oauth/callback',
      code: 'TEST-code-123',
      codeVerifier: 'a'.repeat(64),
      scopes: ['https://www.googleapis.com/auth/drive.readonly'],
    };
    const run = async (res: OAuthHttpResponse | Error): Promise<OAuthFlowError> => {
      const http: OAuthHttpClient = {
        request: async () => {
          if (res instanceof Error) throw res;
          return res;
        },
      };
      try {
        await exchangeAuthorizationCode({ ...base, http });
      } catch (e) {
        return e as OAuthFlowError;
      }
      throw new Error('aucune erreur');
    };
    const resp = (status: number, body: unknown): OAuthHttpResponse => ({
      status,
      headers: {},
      body: Buffer.from(typeof body === 'string' ? body : JSON.stringify(body)),
    });
    let e = await run(resp(400, { error: 'access_denied' }));
    expect(e.template).toBe('Échange du code refusé par le fournisseur ({code}).');
    expect(e.message).toBe('Échange du code refusé par le fournisseur (access_denied).');
    e = await run(resp(502, 'pas du json'));
    expect(e.template).toBe('Échange du code refusé par le fournisseur (réponse {status}).');
    expect(e.message).toBe('Échange du code refusé par le fournisseur (réponse 502).');
    e = await run(resp(400, { error: 'invalid_grant' }));
    expect(e.message).toBe(
      'Échange du code refusé (invalid_grant) : code expiré ou déjà utilisé, recommencez l’autorisation.',
    );
    expect(e.vars).toBeUndefined();
    e = await run(new Error('réseau'));
    expect(e.template).toBe('Échange du code d’autorisation impossible : fournisseur injoignable.');
    expect(e.message).toBe('Échange du code d’autorisation impossible : fournisseur injoignable.');
  });
});
