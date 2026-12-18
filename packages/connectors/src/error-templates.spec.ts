import {
  ConnectorAuthError,
  ConnectorConfigError,
  ConnectorItemRejectedError,
  ConnectorQuotaError,
  ConnectorRegistry,
  OAuthApiError,
  OAuthHostError,
  OAuthNetworkError,
  RightsWideningError,
  SsrfError,
  assertOfficialApiUrl,
  buildConnector,
  createOAuthApiClient,
  validateConnectorInput,
  type OAuthHttpClient,
  type OAuthHttpResponse,
} from './index';

import { assertGraphUrl } from './connectors/microsoft-graph';

// Les erreurs dynamiques gardent un gabarit français stable (`template`) et des variables (`vars`) ;
// le message rendu reste le texte français exact. Une valeur contenant des accolades n'est jamais
// ré-interprétée.

function thrown(fn: () => unknown): Error & { template?: string; vars?: Record<string, unknown> } {
  try {
    fn();
  } catch (e) {
    return e as never;
  }
  throw new Error('aucune erreur levée');
}

async function caught(p: Promise<unknown>): Promise<Error & { template?: string; vars?: Record<string, unknown> }> {
  try {
    await p;
  } catch (e) {
    return e as never;
  }
  throw new Error('aucune erreur levée');
}

const json = (status: number, body: unknown, headers: Record<string, string> = {}): OAuthHttpResponse => ({
  status,
  headers: { 'content-type': 'application/json', ...headers },
  body: Buffer.from(JSON.stringify(body)),
});

const ENV: NodeJS.ProcessEnv = {
  GED_GOOGLE_CLIENT_ID: 'test-google-client-id',
  GED_GOOGLE_CLIENT_SECRET: 'TEST-google-secret-0000000000',
  GED_MS_CLIENT_ID: 'test-ms-client-id',
  GED_MS_CLIENT_SECRET: 'TEST-ms-secret-1111111111111',
  GED_MS_TENANT: 'common',
};

function session(api: OAuthHttpClient['request'], tokenBody?: () => OAuthHttpResponse) {
  const http: OAuthHttpClient = {
    request: async (req) => {
      if (req.url === 'https://oauth2.googleapis.com/token') {
        return tokenBody ? tokenBody() : json(200, { access_token: 'TEST-access-token-AAAAAAAAAAAA', expires_in: 3600 });
      }
      return api(req);
    },
  };
  return createOAuthApiClient({
    provider: 'google',
    credentials: { refreshToken: 'TEST-refresh-token-4444444444444' },
    env: ENV,
    scopes: ['https://www.googleapis.com/auth/drive.readonly'],
    http,
    now: () => new Date('2026-11-20T10:00:00Z'),
  });
}

const G_API = 'https://www.googleapis.com/drive/v3/files?pageSize=10';

describe('classes d’erreur : modèle + variables', () => {
  it('ConnectorItemRejectedError', () => {
    const e = new ConnectorItemRejectedError('Fichier trop volumineux (limite {max} octets).', { max: 10 });
    expect(e.message).toBe('Fichier trop volumineux (limite 10 octets).');
    expect(e.template).toContain('{max}');
    expect(e.vars).toEqual({ max: 10 });
    const braces = new ConnectorItemRejectedError('Type de fichier non autorisé ({extension}).', { extension: '{max}' });
    expect(braces.message).toBe('Type de fichier non autorisé ({max}).');
  });

  it('ConnectorAuthError : expired avant vars', () => {
    const e = new ConnectorAuthError('Accès refusé par l’API {fournisseur}.', true, { fournisseur: '{x}' });
    expect(e.message).toBe('Accès refusé par l’API {x}.');
    expect(e.expired).toBe(true);
    expect(e.template).toContain('{fournisseur}');
    expect(e.vars).toEqual({ fournisseur: '{x}' });
  });

  it('ConnectorQuotaError : retryAfterMs avant vars', () => {
    const e = new ConnectorQuotaError('Reprise dans {secondes} s.', 5000, { secondes: 5 });
    expect(e.message).toBe('Reprise dans 5 s.');
    expect(e.retryAfterMs).toBe(5000);
    expect(e.template).toContain('{secondes}');
  });

  it('OAuthApiError, OAuthNetworkError, OAuthHostError, SsrfError, RightsWideningError', () => {
    const api = new OAuthApiError('Erreur {statut} de l’API {fournisseur}.', 500, 'r', { statut: 500, fournisseur: '{x}' });
    expect(api.message).toBe('Erreur 500 de l’API {x}.');
    expect(api.status).toBe(500);
    expect(api.reason).toBe('r');
    expect(api.template).toContain('{statut}');

    const net = new OAuthNetworkError('Échec de la connexion à {hote}.', 'ECONNRESET', { hote: '{hote}' });
    expect(net.message).toBe('Échec de la connexion à {hote}.');
    expect(net.code).toBe('ECONNRESET');

    const host = new OAuthHostError('Hôte {hote} refusé.', { hote: '{x}' });
    expect(host.message).toBe('Hôte {x} refusé.');
    expect(host.vars).toEqual({ hote: '{x}' });

    const ssrf = new SsrfError('Nom {nom}.', 'invalid_host', { nom: '{x}' });
    expect(ssrf.message).toBe('Nom {x}.');
    expect(ssrf.code).toBe('invalid_host');

    const rights = new RightsWideningError('Groupe {groupe}.', { groupe: '{x}' });
    expect(rights.message).toBe('Groupe {x}.');
    expect(rights.template).toContain('{groupe}');
  });

  it('ConnectorConfigError : problems conservés, vars non ré-interprétées', () => {
    const e = new ConnectorConfigError('Type inconnu : « {type} ».', ['p'], { type: '{type}' });
    expect(e.message).toBe('Type inconnu : « {type} ».');
    expect(e.problems).toEqual(['p']);
    expect(e.template).toContain('{type}');
  });
});

describe('erreurs réellement produites', () => {
  it('URL d’API : hôte non autorisé pour un fournisseur', () => {
    const e = thrown(() => assertOfficialApiUrl('https://evil.example.com/x', 'google')) as OAuthHostError;
    expect(e).toBeInstanceOf(OAuthHostError);
    expect(e.message).toBe('Hôte non autorisé pour Google : evil.example.com.');
    expect(e.template).toBe('Hôte non autorisé pour {fournisseur} : {hote}.');
    expect(e.vars).toEqual({ fournisseur: 'Google', hote: 'evil.example.com' });
  });

  it('URL d’API : port refusé', () => {
    const e = thrown(() => assertOfficialApiUrl('https://www.googleapis.com:8443/x', 'google')) as OAuthHostError;
    expect(e.message).toBe('URL refusée pour www.googleapis.com : seul le port 443 est admis.');
    expect(e.template).toContain('{hote}');
  });

  it('registre : type inconnu avec accolades, sans ré-interprétation', async () => {
    const registry = new ConnectorRegistry();
    const e = thrown(() => buildConnector(registry, '{x}', { config: {}, credentials: {} })) as ConnectorConfigError;
    expect(e.message).toBe('Type de connecteur inconnu : « {x} ».');
    expect(e.template).toBe('Type de connecteur inconnu : « {type} ».');
    expect(e.vars).toEqual({ type: '{x}' });

    const v = await caught(validateConnectorInput(registry, { connectorType: '{type}', mode: 0, config: {} }));
    expect(v).toBeInstanceOf(ConnectorConfigError);
    expect(v.message).toBe('Type de connecteur inconnu : « {type} ».');
  });

  it('registre : enregistrement d’un type invalide', () => {
    const registry = new ConnectorRegistry();
    const e = thrown(() => registry.register({ type: 'Mauvais{x}' } as never));
    expect(e.message).toBe(
      'Type de connecteur invalide : « Mauvais{x} » (minuscules, chiffres et _ uniquement, 40 caractères au plus).',
    );
  });

  it('Microsoft Graph : jeton de changement, gabarit statique par motif', () => {
    const e = thrown(() => assertGraphUrl('http://exemple.invalide', 'lien de page hors de Microsoft Graph'));
    expect(e.message).toBe(
      'Jeton de changement invalide (lien de page hors de Microsoft Graph) : réinitialisez-le pour relister la source.',
    );
    expect(thrown(() => assertGraphUrl(42)).message).toBe(
      'Jeton de changement invalide (adresse hors de Microsoft Graph) : réinitialisez-le pour relister la source.',
    );
  });

  it('session OAuth : quota, erreur d’API avec et sans motif, fichier trop volumineux', async () => {
    const quota = await caught(session(async () => json(429, {}, { 'retry-after': '120' })).getJson(G_API));
    expect(quota).toBeInstanceOf(ConnectorQuotaError);
    expect(quota.message).toBe('Limite de débit de l’API Google atteinte (réponse 429) : reprise dans 120 s.');
    expect(quota.template).toBe(
      'Limite de débit de l’API {fournisseur} atteinte (réponse {statut}) : reprise dans {secondes} s.',
    );
    expect(quota.vars).toEqual({ fournisseur: 'Google', statut: 429, secondes: 120 });

    const withReason = await caught(
      session(async () =>
        json(403, { error: { code: 403, errors: [{ reason: 'insufficientFilePermissions' }] } }),
      ).getJson(G_API),
    );
    expect(withReason).toBeInstanceOf(OAuthApiError);
    expect(withReason.message).toBe('Erreur 403 de l’API Google (insufficientFilePermissions).');
    expect(withReason.template).toBe('Erreur {statut} de l’API {fournisseur} ({motif}).');
    expect(withReason.vars).toEqual({ statut: 403, fournisseur: 'Google', motif: 'insufficientFilePermissions' });

    const noReason = await caught(session(async () => json(404, {})).getJson(G_API));
    expect(noReason.message).toBe('Erreur 404 de l’API Google.');
    expect(noReason.template).toBe('Erreur {statut} de l’API {fournisseur}.');

    const big = await caught(
      session(async () => ({ status: 200, headers: {}, body: Buffer.alloc(11) })).getBytes(
        'https://www.googleapis.com/drive/v3/files/1?alt=media',
        { maxBytes: 10 },
      ),
    );
    expect(big).toBeInstanceOf(ConnectorItemRejectedError);
    expect(big.message).toBe('Fichier trop volumineux (plafond 10 octets).');
    expect(big.template).toBe('Fichier trop volumineux (plafond {max} octets).');
    expect(big.vars).toEqual({ max: 10 });
  });

  it('session OAuth : identifiants refusés, avec les noms de variables en variable', async () => {
    const e = await caught(
      session(async () => json(200, {}), () => json(401, { error: 'invalid_client' })).authenticate(),
    );
    expect(e).toBeInstanceOf(ConnectorAuthError);
    expect(e.message).toBe(
      'Identifiants de l’application Google refusés (invalid_client) : vérifiez GED_GOOGLE_CLIENT_ID / GED_GOOGLE_CLIENT_SECRET.',
    );
    expect(e.template).toBe(
      'Identifiants de l’application {fournisseur} refusés ({code}) : vérifiez {variables}.',
    );
    expect(e.vars).toMatchObject({ fournisseur: 'Google', code: 'invalid_client' });
  });
});
