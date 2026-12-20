// Liste des hôtes internes autorisés : lue dans l'env fourni par l'appelant (par tenant), jamais
// dans l'environnement du processus. La garde SSRF réelle est utilisée (aucune doublure).
import { SsrfError } from '../ssrf';
import { createDefaultRegistry } from '../default-registry';
import { validateConnectorInput } from '../registry';
import { createDefaultImapClientFactory } from './imap-default';

const ENV_KEY = 'GED_CONNECTOR_ALLOWED_INTERNAL_HOSTS';
const CREDS = { user: 'archives@exemple.test', password: 'motdepasse-de-test' };
const input = (host: string) => ({
  connectorType: 'imap',
  mode: 0 as const,
  config: { host },
  credentials: CREDS,
});
const internal = async (): Promise<string[]> => ['10.20.0.5'];

describe('imap — hôtes internes autorisés par l’env du tenant', () => {
  const reg = createDefaultRegistry();
  const saved = process.env[ENV_KEY];
  afterEach(() => {
    if (saved === undefined) delete process.env[ENV_KEY];
    else process.env[ENV_KEY] = saved;
  });

  it('refuse un hôte interne absent de deps.env', async () => {
    await expect(
      validateConnectorInput(reg, input('imap.interne.test'), {
        resolveHost: internal,
        env: { [ENV_KEY]: '' },
      }),
    ).rejects.toThrow();
    await expect(
      validateConnectorInput(reg, input('imap.interne.test'), { resolveHost: internal }),
    ).rejects.toThrow();
  });

  it('accepte un hôte interne présent dans deps.env', async () => {
    const out = await validateConnectorInput(reg, input('imap.interne.test'), {
      resolveHost: internal,
      env: { [ENV_KEY]: 'imap.interne.test' },
    });
    expect(out.settings).toMatchObject({ host: 'imap.interne.test' });
  });

  it('n’autorise jamais un hôte interne par process.env seul', async () => {
    process.env[ENV_KEY] = 'imap.interne.test';
    await expect(
      validateConnectorInput(reg, input('imap.interne.test'), {
        resolveHost: internal,
        env: { [ENV_KEY]: '' },
      }),
    ).rejects.toThrow();
    await expect(
      validateConnectorInput(reg, input('imap.interne.test'), { resolveHost: internal }),
    ).rejects.toThrow();
  });

  it('un tenant ne bénéficie pas de la liste d’un autre', async () => {
    const envA = { [ENV_KEY]: 'imap.interne.test' };
    const envB = { [ENV_KEY]: 'autre.interne.test' };
    await expect(
      validateConnectorInput(reg, input('imap.interne.test'), { resolveHost: internal, env: envA }),
    ).resolves.toBeDefined();
    await expect(
      validateConnectorInput(reg, input('imap.interne.test'), { resolveHost: internal, env: envB }),
    ).rejects.toThrow();
  });
});

describe('imap — fabrique par défaut et liste fournie par l’appelant', () => {
  const saved = process.env[ENV_KEY];
  afterEach(() => {
    if (saved === undefined) delete process.env[ENV_KEY];
    else process.env[ENV_KEY] = saved;
  });
  const params = {
    host: 'imap.interne.test',
    port: 1,
    secure: true,
    user: 'u',
    password: 'motdepasse-de-test',
    mailbox: 'INBOX',
  };

  it('sans option allowInternal : liste vide, même si process.env en contient une', async () => {
    process.env[ENV_KEY] = 'imap.interne.test';
    const factory = createDefaultImapClientFactory({ resolveHost: async () => ['127.0.0.1'] });
    await expect(factory.connect(params)).rejects.toBeInstanceOf(SsrfError);
  });

  it('hôte absent de la liste fournie : refusé par la garde', async () => {
    const factory = createDefaultImapClientFactory({
      resolveHost: async () => ['127.0.0.1'],
      allowInternal: ['autre.interne.test'],
    });
    await expect(factory.connect(params)).rejects.toBeInstanceOf(SsrfError);
  });

  it('hôte présent dans la liste fournie : la garde laisse passer (échec de connexion, pas SSRF)', async () => {
    const factory = createDefaultImapClientFactory({
      resolveHost: async () => ['127.0.0.1'],
      allowInternal: ['imap.interne.test'],
    });
    const err = await factory.connect(params).catch((e) => e);
    expect(err).toBeInstanceOf(Error);
    expect(err).not.toBeInstanceOf(SsrfError);
  });
});
