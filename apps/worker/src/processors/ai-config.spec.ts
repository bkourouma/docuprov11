import { runAsTenant } from '@archivage/db';
import { GedAiMode } from '@archivage/types';
import {
  AiConfigurationError,
  loadAiConfig,
  readOperatorAiConfig,
  resolveAiApiKey,
  resolveEffectiveConfig,
  type AiSettingRow,
} from './ai-config';

const row = (over: Partial<AiSettingRow> = {}): AiSettingRow => ({
  mode: 1,
  provider: 'ollama',
  model: 'llama',
  endpoint: 'http://ia.local/v1',
  apiKeyRef: null,
  maskingEnabled: true,
  autoApplyThreshold: null,
  timeoutSeconds: 30,
  ...over,
});

describe('resolveAiApiKey', () => {
  it('refuse JWT_SECRET et toute référence hors liste blanche (erreur, plus ignorée)', () => {
    const env = { JWT_SECRET: 'secret-jwt', GED_AI_API_KEY: 'cle-ged' };
    expect(() => resolveAiApiKey('JWT_SECRET', env)).toThrow(AiConfigurationError);
    expect(() => resolveAiApiKey('DATABASE_URL', env, true)).toThrow(AiConfigurationError);
    try {
      resolveAiApiKey('JWT_SECRET', env);
    } catch (err) {
      expect((err as Error).message).not.toContain('secret-jwt');
    }
  });

  it('accepte une référence GED_AI_* partout, avec repli sur GED_AI_API_KEY', () => {
    expect(resolveAiApiKey('GED_AI_PERSO', { GED_AI_PERSO: 'k1', GED_AI_API_KEY: 'k2' })).toBe(
      'k1',
    );
    expect(resolveAiApiKey('GED_AI_PERSO', { GED_AI_API_KEY: 'k2' })).toBe('k2');
  });

  it('OPENAI_API_KEY en référence : seulement si le cloud OpenAI est autorisé', () => {
    expect(resolveAiApiKey('OPENAI_API_KEY', { OPENAI_API_KEY: 'k3' }, true)).toBe('k3');
    expect(() => resolveAiApiKey('OPENAI_API_KEY', { OPENAI_API_KEY: 'k3' }, false)).toThrow(
      AiConfigurationError,
    );
  });

  it('référence vide : GED_AI_API_KEY puis OPENAI_API_KEY (si autorisé), sinon rien', () => {
    expect(resolveAiApiKey(null, { GED_AI_API_KEY: 'a', OPENAI_API_KEY: 'b' })).toBe('a');
    expect(resolveAiApiKey(null, { OPENAI_API_KEY: 'b' }, true)).toBe('b');
    expect(resolveAiApiKey('  ', { OPENAI_API_KEY: 'b' })).toBeNull();
    expect(resolveAiApiKey(null, {})).toBeNull();
  });
});

describe('resolveEffectiveConfig', () => {
  const cloudRow = (over: Partial<AiSettingRow> = {}) =>
    row({
      mode: 2,
      provider: 'openai',
      model: 'gpt-x',
      endpoint: 'https://api.openai.com/v1',
      apiKeyRef: 'OPENAI_API_KEY',
      ...over,
    });
  const ENV = { OPENAI_API_KEY: 'sk-test' };

  it('ligne absente ou mode 0 : désactivé, seuil null, même avec OPENAI_API_KEY', () => {
    for (const r of [null, row({ mode: 0 }), row({ mode: 0, provider: null }), row({ mode: 9 })]) {
      const cfg = resolveEffectiveConfig(r, ENV);
      expect(cfg.mode).toBe(GedAiMode.Desactivee);
      expect(cfg.threshold).toBeNull();
      expect(cfg.apiKey).toBeNull();
      expect(cfg.provider).toBeNull();
    }
    expect(
      resolveEffectiveConfig(row({ mode: 0, autoApplyThreshold: 0.9 }), ENV).threshold,
    ).toBeNull();
  });

  it('OPENAI_API_KEY + endpoint tiers => erreur de configuration', () => {
    expect(() =>
      resolveEffectiveConfig(cloudRow({ endpoint: 'https://api.openai.com.evil.test/v1' }), ENV),
    ).toThrow(AiConfigurationError);
    expect(() =>
      resolveEffectiveConfig(cloudRow({ endpoint: 'https://proxy.example.com/v1' }), ENV),
    ).toThrow(AiConfigurationError);
    expect(() => resolveEffectiveConfig(cloudRow({ provider: 'azure' }), ENV)).toThrow(
      AiConfigurationError,
    );
  });

  it('OPENAI_API_KEY explicite + endpoint http ou avec identifiants => erreur de configuration', () => {
    expect(() =>
      resolveEffectiveConfig(cloudRow({ endpoint: 'http://api.openai.com/v1' }), ENV),
    ).toThrow(AiConfigurationError);
    expect(() =>
      resolveEffectiveConfig(cloudRow({ endpoint: 'https://user:pw@api.openai.com/v1' }), ENV),
    ).toThrow(AiConfigurationError);
  });

  it('OPENAI_API_KEY implicite + endpoint http ou avec identifiants => aucune clé', () => {
    for (const endpoint of ['http://api.openai.com/v1', 'https://user:pw@api.openai.com/v1']) {
      expect(resolveEffectiveConfig(cloudRow({ endpoint, apiKeyRef: null }), ENV).apiKey).toBeNull();
    }
  });

  it('OPENAI_API_KEY + mode local => erreur de configuration', () => {
    expect(() => resolveEffectiveConfig(row({ apiKeyRef: 'OPENAI_API_KEY' }), ENV)).toThrow(
      AiConfigurationError,
    );
  });

  it('OPENAI_API_KEY + openai / api.openai.com => clé résolue', () => {
    expect(resolveEffectiveConfig(cloudRow(), ENV)).toMatchObject({
      mode: GedAiMode.Cloud,
      apiKey: 'sk-test',
      endpoint: 'https://api.openai.com/v1',
    });
    // Repli implicite (référence vide) autorisé dans ce seul cas.
    expect(resolveEffectiveConfig(cloudRow({ apiKeyRef: null }), ENV).apiKey).toBe('sk-test');
    // Endpoint non fixé par l'exploitant : adresse OpenAI par défaut, mais la clé commune n'est pas utilisée.
    expect(resolveEffectiveConfig(cloudRow({ endpoint: null }), ENV).apiKey).toBeNull();
  });

  it('références GED_AI_* valables en local, cloud tiers et OpenAI', () => {
    const env = { GED_AI_PERSO: 'k' };
    expect(resolveEffectiveConfig(row({ apiKeyRef: 'GED_AI_PERSO' }), env).apiKey).toBe('k');
    expect(
      resolveEffectiveConfig(
        cloudRow({ endpoint: 'https://proxy.example.com/v1', apiKeyRef: 'GED_AI_PERSO' }),
        env,
      ).apiKey,
    ).toBe('k');
    expect(resolveEffectiveConfig(cloudRow({ apiKeyRef: 'GED_AI_PERSO' }), env).apiKey).toBe('k');
  });

  it('référence hors liste blanche => erreur', () => {
    expect(() =>
      resolveEffectiveConfig(row({ apiKeyRef: 'JWT_SECRET' }), { JWT_SECRET: 'x' }),
    ).toThrow(AiConfigurationError);
  });

  it('seuil Decimal converti en nombre, valeur hors [0,1] => null', () => {
    expect(
      resolveEffectiveConfig(row({ autoApplyThreshold: { toString: () => '0.800' } }), {})
        .threshold,
    ).toBe(0.8);
    expect(resolveEffectiveConfig(row({ autoApplyThreshold: 7 }), {}).threshold).toBeNull();
    expect(resolveEffectiveConfig(row(), {}).threshold).toBeNull();
  });

  it('local : endpoint de la ligne uniquement', () => {
    expect(resolveEffectiveConfig(row(), {}).endpoint).toBe('http://ia.local/v1');
  });

  it('mode cloud sans fournisseur fixé par l\'exploitant => IA désactivée, aucun repli', () => {
    for (const provider of [null, '', '  ']) {
      const cfg = resolveEffectiveConfig(cloudRow({ provider }), { ...ENV, GED_AI_API_KEY: 'k' });
      expect(cfg).toMatchObject({
        mode: GedAiMode.Desactivee,
        provider: null,
        endpoint: '',
        apiKey: null,
        threshold: null,
      });
    }
  });

  it('mode local sans point d\'accès fixé par l\'exploitant => IA désactivée, aucun repli', () => {
    for (const endpoint of [null, '']) {
      const cfg = resolveEffectiveConfig(row({ endpoint }), {
        GED_AI_LOCAL_ENDPOINT: 'http://gpu:8000/v1',
        GED_AI_API_KEY: 'k',
      });
      expect(cfg).toMatchObject({ mode: GedAiMode.Desactivee, endpoint: '', apiKey: null });
    }
  });

  it('la clé commune exige fournisseur ET point d\'accès fixés', () => {
    const env = { GED_AI_API_KEY: 'commune' };
    expect(resolveEffectiveConfig(row(), env).apiKey).toBe('commune');
    expect(resolveEffectiveConfig(row({ provider: null }), env).apiKey).toBeNull();
    expect(
      resolveEffectiveConfig(cloudRow({ endpoint: null, apiKeyRef: 'GED_AI_PERSO' }), {
        GED_AI_PERSO: 'k',
      }).apiKey,
    ).toBeNull();
  });
});

describe('loadAiConfig', () => {
  /** Faux Prisma : une ligne par tenant, lue uniquement par `where: { tenantId }`. */
  const prismaWith = (rows: Record<number, AiSettingRow | null>) => {
    const findUnique = jest.fn(({ where, select }: { where: { tenantId?: number }; select: Record<string, boolean> }) => {
      if (where.tenantId === undefined) throw new Error('lecture sans tenantId');
      const found = rows[where.tenantId] ?? null;
      if (!found) return Promise.resolve(null);
      const picked = Object.fromEntries(Object.keys(select).map((k) => [k, (found as never)[k]]));
      return Promise.resolve(picked);
    });
    return { prisma: { gedAiSetting: { findUnique } } as never, findUnique };
  };
  const load = (
    rows: Record<number, AiSettingRow | null>,
    env: Record<string, string> = {},
    tenantId = 1,
  ) => {
    const { prisma, findUnique } = prismaWith(rows);
    return { findUnique, run: () => runAsTenant(tenantId, () => loadAiConfig(prisma, env)) };
  };

  it('ligne absente : désactivé, seuil null (même avec OPENAI_API_KEY)', async () => {
    const { run, findUnique } = load({ 1: null }, { OPENAI_API_KEY: 'sk' });
    expect(await run()).toMatchObject({ mode: GedAiMode.Desactivee, threshold: null, apiKey: null });
    expect(findUnique).toHaveBeenCalledTimes(1);
    expect(findUnique.mock.calls[0]?.[0].where).toEqual({ tenantId: 1 });
  });

  it('mode 0 : désactivé, seuil null', async () => {
    const { run } = load({ 1: row({ mode: 0, autoApplyThreshold: 0.5 }) });
    expect(await run()).toMatchObject({ mode: GedAiMode.Desactivee, threshold: null });
  });

  it('local : endpoint et seuil Decimal de la ligne', async () => {
    const { run } = load({ 1: row({ autoApplyThreshold: { toString: () => '0.850' } }) });
    expect(await run()).toMatchObject({
      mode: GedAiMode.Locale,
      endpoint: 'http://ia.local/v1',
      threshold: 0.85,
      timeoutSeconds: 30,
    });
  });

  it('cloud : clé résolue depuis l’environnement fourni', async () => {
    const { run } = load(
      {
        1: row({
          mode: 2,
          provider: 'openai',
          endpoint: 'https://api.openai.com/v1',
          apiKeyRef: 'OPENAI_API_KEY',
          autoApplyThreshold: { toString: () => '0.9' },
        }),
      },
      { OPENAI_API_KEY: 'sk-1' },
    );
    expect(await run()).toMatchObject({ mode: GedAiMode.Cloud, apiKey: 'sk-1', threshold: 0.9 });
  });

  it('cloud tiers + OPENAI_API_KEY : rejette avec AiConfigurationError', async () => {
    const { run } = load(
      {
        1: row({ mode: 2, provider: 'openai', endpoint: 'https://x.test/v1', apiKeyRef: 'OPENAI_API_KEY' }),
      },
      { OPENAI_API_KEY: 'sk-1' },
    );
    await expect(run()).rejects.toBeInstanceOf(AiConfigurationError);
  });

  describe('isolation entre deux tenants', () => {
    const rows = () => ({
      1: row({ mode: 1, endpoint: 'http://a.local/v1', model: 'modele-a', timeoutSeconds: 10 }),
      2: row({ mode: 0, endpoint: 'http://b.local/v1', model: 'modele-b', timeoutSeconds: 99 }),
    });

    it('chaque job lit la ligne de son tenant, jamais celle d’un autre', async () => {
      const { prisma, findUnique } = prismaWith(rows());
      const a = await runAsTenant(1, () => loadAiConfig(prisma, {}));
      const b = await runAsTenant(2, () => loadAiConfig(prisma, {}));
      expect(a).toMatchObject({ mode: GedAiMode.Locale, endpoint: 'http://a.local/v1', model: 'modele-a', timeoutSeconds: 10 });
      expect(b).toMatchObject({ mode: GedAiMode.Desactivee });
      for (const [arg] of findUnique.mock.calls) {
        expect([{ tenantId: 1 }, { tenantId: 2 }]).toContainEqual(arg.where);
      }
    });

    it('la configuration exploitante d\'un tenant ne sert jamais à un autre (cloud sans fournisseur, local sans adresse)', async () => {
      const { prisma } = prismaWith({
        1: row({ mode: 2, provider: 'openai', endpoint: 'https://api.openai.com/v1', apiKeyRef: 'OPENAI_API_KEY' }),
        2: row({ mode: 2, provider: null }),
        3: row({ mode: 1, endpoint: null }),
      });
      const env = { OPENAI_API_KEY: 'sk-1', GED_AI_LOCAL_ENDPOINT: 'http://gpu:8000/v1' };
      expect(await runAsTenant(1, () => loadAiConfig(prisma, env))).toMatchObject({ mode: GedAiMode.Cloud, apiKey: 'sk-1' });
      expect(await runAsTenant(2, () => loadAiConfig(prisma, env))).toMatchObject({ mode: GedAiMode.Desactivee, apiKey: null });
      expect(await runAsTenant(3, () => loadAiConfig(prisma, env))).toMatchObject({ mode: GedAiMode.Desactivee, endpoint: '' });
    });

    it('pas de cache : une modification de la ligne est vue au job suivant', async () => {
      const data = rows();
      const { prisma } = prismaWith(data);
      expect((await runAsTenant(1, () => loadAiConfig(prisma, {}))).timeoutSeconds).toBe(10);
      data[1].timeoutSeconds = 77;
      expect((await runAsTenant(1, () => loadAiConfig(prisma, {}))).timeoutSeconds).toBe(77);
      expect((await runAsTenant(2, () => loadAiConfig(prisma, {}))).timeoutSeconds).toBe(99);
    });

    it('sans contexte tenant et sans tenant explicite, la lecture est refusée', async () => {
      const { prisma } = prismaWith(rows());
      await expect(loadAiConfig(prisma, {})).rejects.toThrow();
    });

    it('readOperatorAiConfig lit la part exploitant du tenant demandé', async () => {
      const { prisma } = prismaWith(rows());
      await expect(readOperatorAiConfig(prisma, 1)).resolves.toMatchObject({ model: 'modele-a' });
      await expect(readOperatorAiConfig(prisma, 2)).resolves.toMatchObject({ model: 'modele-b' });
      await expect(readOperatorAiConfig(prisma, 3)).resolves.toBeNull();
    });
  });
});
