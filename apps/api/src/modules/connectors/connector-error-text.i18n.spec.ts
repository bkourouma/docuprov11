import { randomBytes } from 'node:crypto';
import {
  assertRedirectUriAllowed,
  decryptCredentials,
  deriveStateKey,
  encryptCredentials,
  exchangeAuthorizationCode,
  getProviderConfig,
  loadKeyRing,
  resolveCredentialsRef,
  verifyOAuthState,
  type OAuthHttpClient,
  type OAuthHttpResponse,
} from '@archivage/connectors';
import { runWithLocale } from '../../i18n';
import connectorsMessages from '../../i18n/messages/connectors';
import {
  connectorErrorText,
  isConnectorTemplateError,
  type ConnectorTemplateError,
} from './connector-error-text';

const b64 = (n = 32): string => randomBytes(n).toString('base64');
const messages = connectorsMessages as Record<string, unknown>;

function thrown(fn: () => unknown): ConnectorTemplateError {
  try {
    fn();
  } catch (e) {
    expect(isConnectorTemplateError(e)).toBe(true);
    return e as ConnectorTemplateError;
  }
  throw new Error('aucune erreur levée');
}

async function thrownAsync(res: OAuthHttpResponse | Error): Promise<ConnectorTemplateError> {
  const http: OAuthHttpClient = {
    request: async () => {
      if (res instanceof Error) throw res;
      return res;
    },
  };
  try {
    await exchangeAuthorizationCode({
      env: { GED_GOOGLE_CLIENT_ID: 'id', GED_GOOGLE_CLIENT_SECRET: 'TEST-secret-xxxxxxxx' },
      provider: 'google',
      redirectUri: 'https://docupro.example.com/ged/oauth/callback',
      code: 'TEST-code-123',
      codeVerifier: 'a'.repeat(64),
      scopes: ['https://www.googleapis.com/auth/drive.readonly'],
      http,
    });
  } catch (e) {
    return e as ConnectorTemplateError;
  }
  throw new Error('aucune erreur levée');
}
const resp = (status: number, body: unknown): OAuthHttpResponse => ({
  status,
  headers: {},
  body: Buffer.from(typeof body === 'string' ? body : JSON.stringify(body)),
});

const REF = 'GED_CONNECTOR_SECRET_DEMO';
const KEY = b64();

/** Cas : une erreur par modèle atteignable ; `fr` est le message d'origine, au caractère près. */
const CASES: Array<
  [string, () => ConnectorTemplateError | Promise<ConnectorTemplateError>, string]
> = [
  [
    'crypto statique',
    () => thrown(() => decryptCredentials('x', null, { activeKeyId: 'k1', keys: {} })),
    'Identifiant de clé de chiffrement manquant ou invalide',
  ],
  [
    'crypto clé absente',
    () => thrown(() => loadKeyRing({})),
    'GED_CONNECTOR_KEY absente : impossible de chiffrer les identifiants des connecteurs',
  ],
  [
    'crypto clé inconnue',
    () => thrown(() => decryptCredentials('x', 'k9', { activeKeyId: 'k1', keys: {} })),
    'Clé de chiffrement inconnue (rotation ?) : remettez l’ancienne clé dans GED_CONNECTOR_KEY_PREVIOUS',
  ],
  [
    'crypto taille',
    () => thrown(() => loadKeyRing({ GED_CONNECTOR_KEY: b64(16) })),
    'GED_CONNECTOR_KEY : la clé doit faire exactement 32 octets (AES-256)',
  ],
  [
    'crypto base64',
    () => thrown(() => loadKeyRing({ GED_CONNECTOR_KEY: '***' })),
    'GED_CONNECTOR_KEY : la clé doit être encodée en base64 standard (ex. « openssl rand -base64 32 »)',
  ],
  [
    'crypto id clé',
    () => thrown(() => loadKeyRing({ GED_CONNECTOR_KEY: KEY, GED_CONNECTOR_KEY_ID: 'a b' })),
    'GED_CONNECTOR_KEY_ID invalide : 1 à 50 caractères parmi lettres, chiffres, « _ » et « - »',
  ],
  [
    'crypto précédente format',
    () =>
      thrown(() =>
        loadKeyRing({ GED_CONNECTOR_KEY: KEY, GED_CONNECTOR_KEY_PREVIOUS: `a:${b64()},x` }),
      ),
    'GED_CONNECTOR_KEY_PREVIOUS (entrée n° 2) : format attendu « identifiant:clé_base64 »',
  ],
  [
    'crypto précédente id',
    () =>
      thrown(() =>
        loadKeyRing({ GED_CONNECTOR_KEY: KEY, GED_CONNECTOR_KEY_PREVIOUS: `a b:${b64()}` }),
      ),
    'GED_CONNECTOR_KEY_PREVIOUS (entrée n° 1) : identifiant invalide (1 à 50 caractères parmi lettres, chiffres, « _ » et « - »)',
  ],
  [
    'crypto précédente doublon',
    () =>
      thrown(() =>
        loadKeyRing({
          GED_CONNECTOR_KEY: KEY,
          GED_CONNECTOR_KEY_PREVIOUS: `a:${b64()},a:${b64()}`,
        }),
      ),
    'GED_CONNECTOR_KEY_PREVIOUS (entrée n° 2) : identifiant de clé en double',
  ],
  [
    'crypto précédente taille',
    () =>
      thrown(() =>
        loadKeyRing({ GED_CONNECTOR_KEY: KEY, GED_CONNECTOR_KEY_PREVIOUS: `a:${b64(8)}` }),
      ),
    'GED_CONNECTOR_KEY_PREVIOUS (entrée n° 1) : la clé doit faire exactement 32 octets (AES-256)',
  ],
  [
    'crypto précédente base64',
    () =>
      thrown(() => loadKeyRing({ GED_CONNECTOR_KEY: KEY, GED_CONNECTOR_KEY_PREVIOUS: 'a:***' })),
    'GED_CONNECTOR_KEY_PREVIOUS (entrée n° 1) : la clé doit être encodée en base64 standard (ex. « openssl rand -base64 32 »)',
  ],
  [
    'crypto référence refusée',
    () => thrown(() => resolveCredentialsRef('JWT_SECRET', {})),
    'Référence d’identifiants refusée : seules les variables GED_CONNECTOR_SECRET_… sont autorisées',
  ],
  [
    'crypto variable absente',
    () => thrown(() => resolveCredentialsRef(REF, {})),
    `Variable d’environnement ${REF} absente ou vide`,
  ],
  [
    'crypto variable volumineuse',
    () => thrown(() => resolveCredentialsRef(REF, { [REF]: 'x'.repeat(70 * 1024) })),
    `Variable d’environnement ${REF} trop volumineuse`,
  ],
  [
    'crypto variable json',
    () => thrown(() => resolveCredentialsRef(REF, { [REF]: 'pas du json' })),
    `Variable d’environnement ${REF} : JSON invalide (objet « nom → valeur » attendu)`,
  ],
  [
    'crypto variable objet',
    () => thrown(() => resolveCredentialsRef(REF, { [REF]: '[1]' })),
    `Variable d’environnement ${REF} : objet « nom → valeur » attendu`,
  ],
  [
    'crypto variable chaînes',
    () => thrown(() => resolveCredentialsRef(REF, { [REF]: '{"a":1}' })),
    `Variable d’environnement ${REF} : toutes les valeurs doivent être des chaînes`,
  ],
  [
    'crypto variable champ',
    () => thrown(() => resolveCredentialsRef(REF, { [REF]: '{"__proto__":"a"}' })),
    `Variable d’environnement ${REF} : nom de champ interdit`,
  ],
  [
    'crypto chiffrer objet',
    () => thrown(() => encryptCredentials(null as never, loadKeyRing({ GED_CONNECTOR_KEY: KEY }))),
    'Identifiants à chiffrer : objet « nom → valeur » attendu',
  ],
  [
    'crypto chiffrer trousseau',
    () => thrown(() => encryptCredentials({}, { activeKeyId: 'k1', keys: {} })),
    'Trousseau invalide : clé de chiffrement active introuvable',
  ],
  [
    'crypto chiffrer volume',
    () =>
      thrown(() =>
        encryptCredentials({ a: 'x'.repeat(70 * 1024) }, loadKeyRing({ GED_CONNECTOR_KEY: KEY })),
      ),
    'Identifiants trop volumineux pour être chiffrés',
  ],
  [
    'crypto déchiffrer',
    () => thrown(() => decryptCredentials('x', 'k1', loadKeyRing({ GED_CONNECTOR_KEY: KEY }))),
    'Déchiffrement des identifiants impossible (données altérées ou clé incorrecte)',
  ],
  [
    'oauth google',
    () => thrown(() => getProviderConfig('google', { GED_GOOGLE_CLIENT_ID: 'x' })),
    'Fournisseur Google non configuré : variable(s) d’environnement manquante(s) GED_GOOGLE_CLIENT_SECRET.',
  ],
  [
    'oauth microsoft',
    () => thrown(() => getProviderConfig('microsoft', {})),
    'Fournisseur Microsoft non configuré : variable(s) d’environnement manquante(s) GED_MS_CLIENT_ID, GED_MS_CLIENT_SECRET, GED_MS_TENANT.',
  ],
  [
    'oauth locataire',
    () =>
      thrown(() =>
        getProviderConfig('microsoft', {
          GED_MS_CLIENT_ID: 'a',
          GED_MS_CLIENT_SECRET: 'b',
          GED_MS_TENANT: 'x y!',
        }),
      ),
    'GED_MS_TENANT invalide : identifiant de locataire (GUID), nom de domaine, ou common / organizations / consumers attendu.',
  ],
  [
    'oauth inconnu',
    () => thrown(() => getProviderConfig('autre' as never, {})),
    'Fournisseur OAuth inconnu.',
  ],
  [
    'oauth clé absente',
    () => thrown(() => deriveStateKey({})),
    'GED_CONNECTOR_KEY absente : impossible de signer l’état d’une autorisation OAuth.',
  ],
  [
    'oauth redirection',
    () => thrown(() => assertRedirectUriAllowed('https://a.example/x', [])),
    'URI de redirection non autorisée : elle doit figurer exactement dans GED_OAUTH_REDIRECT_URIS.',
  ],
  [
    'oauth state',
    () => thrown(() => verifyOAuthState('n’importe quoi', Buffer.alloc(32), new Date())),
    'Autorisation refusée : paramètre state invalide.',
  ],
  [
    'oauth échange refusé code',
    () => thrownAsync(resp(400, { error: 'access_denied' })),
    'Échange du code refusé par le fournisseur (access_denied).',
  ],
  [
    'oauth échange refusé réponse',
    () => thrownAsync(resp(502, 'pas du json')),
    'Échange du code refusé par le fournisseur (réponse 502).',
  ],
  [
    'oauth échange invalid_grant',
    () => thrownAsync(resp(400, { error: 'invalid_grant' })),
    'Échange du code refusé (invalid_grant) : code expiré ou déjà utilisé, recommencez l’autorisation.',
  ],
  [
    'oauth échange injoignable',
    () => thrownAsync(new Error('réseau')),
    'Échange du code d’autorisation impossible : fournisseur injoignable.',
  ],
  [
    'oauth pas de jeton',
    () => thrownAsync(resp(200, { access_token: 'a' })),
    'Le fournisseur n’a pas délivré de jeton de rafraîchissement : retirez l’accès de DocuPro dans le compte concerné, puis autorisez de nouveau.',
  ],
];

describe('connectorErrorText : modèles traduisibles', () => {
  it.each(CASES)(
    '%s : fr identique, en/es/ar traduits, modèle présent dans connectors.ts',
    async (_name, make, fr) => {
      const e = await make();
      expect(e.message).toBe(fr);
      expect(Object.hasOwn(messages, e.template)).toBe(true);
      expect(connectorErrorText(e)).toBe(fr);
      expect(runWithLocale('fr', () => connectorErrorText(e))).toBe(fr);
      for (const locale of ['en', 'es', 'ar'] as const) {
        const text = runWithLocale(locale, () => connectorErrorText(e));
        expect(text).not.toBe(fr);
        expect(text).not.toMatch(/\{[a-z]+\}/);
      }
      // Les noms de variables d'environnement et valeurs brutes restent tels quels.
      for (const v of Object.values(e.vars ?? {})) {
        for (const locale of ['en', 'es', 'ar'] as const) {
          expect(runWithLocale(locale, () => connectorErrorText(e))).toContain(String(v));
        }
      }
    },
  );

  it('rendu précis d’un message dynamique et d’un statique', () => {
    const dyn = thrown(() => resolveCredentialsRef(REF, {}));
    expect(runWithLocale('en', () => connectorErrorText(dyn))).toBe(
      `Environment variable ${REF} missing or empty`,
    );
    expect(runWithLocale('es', () => connectorErrorText(dyn))).toBe(
      `Variable de entorno ${REF} ausente o vacía`,
    );
    expect(runWithLocale('ar', () => connectorErrorText(dyn))).toBe(
      `متغيّر البيئة ${REF} غير موجود أو فارغ`,
    );
    const st = thrown(() => getProviderConfig('autre' as never, {}));
    expect(runWithLocale('en', () => connectorErrorText(st))).toBe('Unknown OAuth provider.');
    expect(runWithLocale('es', () => connectorErrorText(st))).toBe('Proveedor OAuth desconocido.');
    expect(runWithLocale('ar', () => connectorErrorText(st))).toBe('مزوّد OAuth غير معروف.');
  });

  it('une valeur contenant {x} n’est pas ré-interprétée', () => {
    const e = thrown(() => getProviderConfig('google', {}));
    expect(runWithLocale('en', () => connectorErrorText(e))).toContain(
      'GED_GOOGLE_CLIENT_ID, GED_GOOGLE_CLIENT_SECRET',
    );
  });
});
