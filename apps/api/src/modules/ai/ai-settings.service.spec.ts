import { BadRequestException } from '@nestjs/common';
import { Prisma, type GedAiSetting } from '@prisma/client';
import { runAsTenant } from '@archivage/db';
import { AiSettingsService } from './ai-settings.service';
import type { AuthUser } from '../auth/auth.types';

const actor: AuthUser = { userId: 1, username: 'admin', isAdmin: true, userGroupId: 7 };
const TENANT_A = 11;
const TENANT_B = 22;

/** Ligne par défaut : IA désactivée. */
function row(partial: Partial<GedAiSetting> = {}): GedAiSetting {
  return {
    gedAiSettingId: 1,
    tenantId: TENANT_A,
    mode: 0,
    provider: null,
    model: null,
    embeddingModel: null,
    embeddingDimension: 1024,
    endpoint: null,
    apiKeyRef: null,
    maskingEnabled: true,
    autoApplyThreshold: null,
    timeoutSeconds: 60,
    updatedAt: new Date('2026-11-20T10:00:00Z'),
    updatedBy: null,
    ...partial,
  };
}

/**
 * Faux Prisma à état conservé, une ligne par tenant : lecture et écriture se font uniquement
 * `where: { tenantId }`, comme avec l'extension du socle.
 */
function setup(
  initial: Record<number, GedAiSetting | null> | GedAiSetting | null,
  env: Record<string, string | undefined> = {},
) {
  const store = new Map<number, GedAiSetting>();
  if (initial && 'gedAiSettingId' in initial) store.set(initial.tenantId, initial);
  else if (initial) {
    for (const [id, r] of Object.entries(initial)) if (r) store.set(Number(id), r);
  }
  const prisma = {
    gedAiSetting: {
      findUnique: jest.fn(({ where }: { where: { tenantId?: number } }) => {
        if (where.tenantId === undefined) throw new Error('lecture sans tenantId');
        return Promise.resolve(store.get(where.tenantId) ?? null);
      }),
      upsert: jest.fn(
        ({
          where,
          create,
          update,
        }: {
          where: { tenantId: number };
          create: Partial<GedAiSetting>;
          update: Partial<GedAiSetting>;
        }) => {
          // Prisma rend un Decimal, pas un number : le faux doit en faire autant.
          const toDecimal = <T extends Partial<GedAiSetting>>(d: T): T =>
            d.autoApplyThreshold == null
              ? d
              : { ...d, autoApplyThreshold: new Prisma.Decimal(d.autoApplyThreshold as never) };
          const current = store.get(where.tenantId);
          const next = current
            ? { ...current, ...toDecimal(update) }
            : row({ ...toDecimal(create), tenantId: where.tenantId });
          store.set(where.tenantId, next);
          return Promise.resolve(next);
        },
      ),
    },
    gedAiMaskingRule: { findMany: jest.fn().mockResolvedValue([]) },
  };
  const config = { get: jest.fn((k: string) => env[k]) };
  const service = new AiSettingsService(prisma as never, config as never);
  const as = <T>(tenantId: number, fn: () => Promise<T>): Promise<T> => runAsTenant(tenantId, fn);
  return { service, prisma, store, as };
}

describe('AiSettingsService', () => {
  describe('update() — règles métier (miroir des CHECK SQL)', () => {
    it('refuse le cloud avec masquage coupé EXPLICITE', async () => {
      const { service, prisma, as } = setup(row());
      await expect(
        as(TENANT_A, () => service.update({ mode: 2, maskingEnabled: false }, actor)),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.gedAiSetting.upsert).not.toHaveBeenCalled();
    });

    it('refuse le cloud quand le masquage est coupé dans la ligne EXISTANTE', async () => {
      const { service, prisma, as } = setup(row({ mode: 1, endpoint: 'http://ollama:11434', maskingEnabled: false }));
      await expect(as(TENANT_A, () => service.update({ mode: 2 }, actor))).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(prisma.gedAiSetting.upsert).not.toHaveBeenCalled();
    });

    it('refuse de couper le masquage sur une ligne déjà en cloud', async () => {
      const { service, as } = setup(row({ mode: 2, provider: 'openai' }));
      await expect(
        as(TENANT_A, () => service.update({ maskingEnabled: false }, actor)),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it.each([-0.1, 1.5, Number.NaN])('refuse le seuil %s hors de 0..1', async (autoApplyThreshold) => {
      const { service, as } = setup(row());
      await expect(
        as(TENANT_A, () => service.update({ autoApplyThreshold }, actor)),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('accepte un seuil null, 0 et 1', async () => {
      const { service, as } = setup(row());
      for (const autoApplyThreshold of [null, 0, 1, 0.85]) {
        await expect(
          as(TENANT_A, () => service.update({ autoApplyThreshold }, actor)),
        ).resolves.toBeDefined();
      }
    });

    it.each([0, 601])('refuse un délai de %s secondes', async (timeoutSeconds) => {
      const { service, as } = setup(row());
      await expect(
        as(TENANT_A, () => service.update({ timeoutSeconds }, actor)),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('le mode local exige une adresse fixée par l’exploitant (ligne ou variable locale)', async () => {
      const sans = setup(row());
      await expect(sans.as(TENANT_A, () => sans.service.update({ mode: 1 }, actor))).rejects.toBeInstanceOf(
        BadRequestException,
      );
      const avecLigne = setup(row({ endpoint: 'http://ollama:11434', model: 'llama3' }));
      await expect(
        avecLigne.as(TENANT_A, () => avecLigne.service.update({ mode: 1 }, actor)),
      ).resolves.toMatchObject({ mode: 1 });
      const avecEnv = setup(row(), { GED_AI_LOCAL_ENDPOINT: 'http://ollama:11434' });
      await expect(
        avecEnv.as(TENANT_A, () => avecEnv.service.update({ mode: 1 }, actor)),
      ).resolves.toMatchObject({ mode: 1 });
    });
  });

  describe('update() — écriture (part tenant seulement)', () => {
    it('upsert par tenantId ; ne contient jamais de champ de la part exploitant', async () => {
      const { service, prisma, as } = setup(row());
      await as(TENANT_A, () => service.update({ mode: 2, timeoutSeconds: 90 }, actor));

      const call = prisma.gedAiSetting.upsert.mock.calls[0][0] as unknown as {
        where: unknown;
        create: Record<string, unknown>;
        update: Record<string, unknown>;
      };
      expect(call.where).toEqual({ tenantId: TENANT_A });
      expect(call.create).toMatchObject({ tenantId: TENANT_A, mode: 2, timeoutSeconds: 90, updatedBy: 7 });
      expect(call.update).toMatchObject({ mode: 2, timeoutSeconds: 90, updatedBy: 7 });
      for (const part of [call.create, call.update]) {
        for (const reserved of ['provider', 'model', 'embeddingModel', 'embeddingDimension', 'endpoint', 'apiKeyRef']) {
          expect(part).not.toHaveProperty(reserved);
        }
      }
    });

    it('cloud : le fournisseur de l’exploitant est conservé, rien n’est écrit par défaut', async () => {
      const { service, store, as } = setup(row({ provider: 'mistral', model: 'mistral-large' }));
      const view = await as(TENANT_A, () => service.update({ mode: 2 }, actor));
      expect(view).toMatchObject({ mode: 2, provider: 'mistral', model: 'mistral-large' });
      expect(store.get(TENANT_A)).toMatchObject({ provider: 'mistral', endpoint: null });
    });

    it('un champ absent ne touche pas la valeur enregistrée', async () => {
      const { service, as } = setup(row({ mode: 1, endpoint: 'http://ollama:11434', model: 'llama3' }));
      const kept = await as(TENANT_A, () => service.update({ timeoutSeconds: 120 }, actor));
      expect(kept).toMatchObject({ mode: 1, model: 'llama3', timeoutSeconds: 120 });
    });

    it('première écriture d’un tenant sans ligne : création pour ce tenant', async () => {
      const { service, store, as } = setup(null);
      await as(TENANT_B, () => service.update({ mode: 0, timeoutSeconds: 30 }, actor));
      expect(store.get(TENANT_B)).toMatchObject({ tenantId: TENANT_B, timeoutSeconds: 30 });
      expect(store.has(TENANT_A)).toBe(false);
    });
  });

  describe('isolation entre deux tenants', () => {
    const initial = () => ({
      [TENANT_A]: row({ tenantId: TENANT_A, gedAiSettingId: 1, mode: 0, timeoutSeconds: 60, provider: 'openai' }),
      [TENANT_B]: row({ tenantId: TENANT_B, gedAiSettingId: 2, mode: 0, timeoutSeconds: 45, provider: 'mistral' }),
    });

    it('la modification dans A ne change pas B (lecture, vue, configuration effective)', async () => {
      const { service, store, as } = setup(initial());
      await as(TENANT_A, () => service.update({ mode: 2, timeoutSeconds: 200, autoApplyThreshold: 0.7 }, actor));

      expect(store.get(TENANT_A)).toMatchObject({ mode: 2, timeoutSeconds: 200 });
      expect(store.get(TENANT_B)).toMatchObject({ mode: 0, timeoutSeconds: 45, provider: 'mistral' });

      await expect(as(TENANT_B, () => service.getView())).resolves.toMatchObject({
        mode: 0,
        timeoutSeconds: 45,
        provider: 'mistral',
      });
      await expect(as(TENANT_B, () => service.getEffective())).resolves.toMatchObject({
        mode: 0,
        timeoutSeconds: 45,
        autoApplyThreshold: null,
      });
      await expect(as(TENANT_A, () => service.getView())).resolves.toMatchObject({
        mode: 2,
        timeoutSeconds: 200,
        autoApplyThreshold: 0.7,
      });
    });

    it('toute lecture se fait par le tenant courant, jamais par identifiant 1', async () => {
      const { service, prisma, as } = setup(initial());
      await as(TENANT_B, () => service.getView());
      for (const [arg] of prisma.gedAiSetting.findUnique.mock.calls as unknown as Array<[{ where: object }]>) {
        expect(arg.where).toEqual({ tenantId: TENANT_B });
      }
    });

    it('sans contexte tenant, la lecture est refusée', () => {
      const { service } = setup(initial());
      expect(() => service.getRow()).toThrow();
    });

    it('readOperatorAiConfig(tenantId) renvoie la config du tenant demandé', async () => {
      const { service } = setup(initial());
      await expect(service.readOperatorAiConfig(TENANT_A)).resolves.toMatchObject({ provider: 'openai' });
      await expect(service.readOperatorAiConfig(TENANT_B)).resolves.toMatchObject({ provider: 'mistral' });
      await expect(service.readOperatorAiConfig(999)).resolves.toMatchObject({ provider: null, endpoint: null });
    });
  });

  describe('getEffective() / getView()', () => {
    it('ligne absente : IA désactivée, seuil null', async () => {
      const { service, as } = setup(null);
      await expect(as(TENANT_A, () => service.getEffective())).resolves.toMatchObject({
        mode: 0,
        autoApplyThreshold: null,
        embeddingDimension: 1024,
      });
    });

    it('mode 0 + OPENAI_API_KEY => IA désactivée, aucun repli (ligne présente ou absente)', async () => {
      for (const initial of [row(), null]) {
        const { service, as } = setup(initial, { OPENAI_API_KEY: 'sk-secret-value' });
        const eff = await as(TENANT_A, () => service.getEffective());
        expect(eff).toMatchObject({ mode: 0, provider: null, apiKeyRef: null, endpoint: null });
        expect(eff).not.toHaveProperty('legacyEnvFallback');
      }
    });

    it('un mode choisi ne dépend pas de OPENAI_API_KEY', async () => {
      const { service, as } = setup(row({ mode: 1, endpoint: 'http://ollama:11434' }), {
        OPENAI_API_KEY: 'sk-secret-value',
      });
      await expect(as(TENANT_A, () => service.getEffective())).resolves.toMatchObject({ mode: 1 });
    });

    it('seuil d’auto-application : null en mode 0 même si une valeur est stockée', async () => {
      const { service, as } = setup(row({ mode: 0, autoApplyThreshold: new Prisma.Decimal('0.9') }));
      await expect(as(TENANT_A, () => service.getEffective())).resolves.toMatchObject({ autoApplyThreshold: null });
      // la vue, elle, montre la valeur stockée
      await expect(as(TENANT_A, () => service.getView())).resolves.toMatchObject({ autoApplyThreshold: 0.9 });
    });

    it('la configuration effective reprend la part exploitant de la ligne du tenant', async () => {
      const { service, as } = setup(
        row({ mode: 2, provider: 'openai', model: 'm', endpoint: 'https://api.openai.com/v1', apiKeyRef: 'GED_AI_K' }),
      );
      await expect(as(TENANT_A, () => service.getEffective())).resolves.toMatchObject({
        provider: 'openai',
        model: 'm',
        endpoint: 'https://api.openai.com/v1',
        apiKeyRef: 'GED_AI_K',
      });
    });

    it('la vue du tenant ne contient ni adresse du service ni référence de clé', async () => {
      const { service, as } = setup(
        row({ mode: 2, provider: 'openai', model: 'm', endpoint: 'https://interne.invalid/v1', apiKeyRef: 'GED_AI_K' }),
        { GED_AI_K: 'valeur-secrete' },
      );
      const view = await as(TENANT_A, () => service.getView());
      expect(view).toMatchObject({ provider: 'openai', model: 'm', apiKeyConfigured: true });
      expect(view).not.toHaveProperty('endpoint');
      expect(view).not.toHaveProperty('apiKeyRef');
      const json = JSON.stringify(view);
      expect(json).not.toContain('interne.invalid');
      expect(json).not.toContain('GED_AI_K');
      expect(json).not.toContain('valeur-secrete');
    });

    describe('apiKeyConfigured (même règle que la fabrique)', () => {
      const keyOf = async (r: GedAiSetting | null, env: Record<string, string>) => {
        const { service, as } = setup(r, env);
        return (await as(TENANT_A, () => service.getView())).apiKeyConfigured;
      };

      it('OPENAI_API_KEY : cloud + openai + api.openai.com seulement', async () => {
        const env = { OPENAI_API_KEY: 'sk-x' };
        expect(await keyOf(row({ mode: 2, provider: 'openai' }), env)).toBe(true);
        expect(await keyOf(row({ mode: 2 }), env)).toBe(true);
        expect(await keyOf(row({ mode: 2, provider: 'openai', endpoint: 'https://api.openai.com/v1' }), env)).toBe(true);
        expect(await keyOf(row({ mode: 2, provider: 'openai', apiKeyRef: 'OPENAI_API_KEY' }), env)).toBe(true);
      });

      it('OPENAI_API_KEY refusée : mode local, mode 0, fournisseur ou hôte tiers', async () => {
        const env = { OPENAI_API_KEY: 'sk-x' };
        expect(await keyOf(row({ mode: 1, endpoint: 'http://x' }), env)).toBe(false);
        expect(await keyOf(row(), env)).toBe(false);
        expect(await keyOf(null, env)).toBe(false);
        expect(await keyOf(row({ mode: 2, provider: 'mistral' }), env)).toBe(false);
        expect(await keyOf(row({ mode: 2, provider: 'openai', endpoint: 'https://api.mistral.ai/v1' }), env)).toBe(false);
        expect(await keyOf(row({ mode: 2, provider: 'openai', endpoint: 'http://api.openai.com/v1' }), env)).toBe(false);
        expect(
          await keyOf(row({ mode: 1, endpoint: 'http://x', apiKeyRef: 'OPENAI_API_KEY' }), env),
        ).toBe(false);
      });

      it('référence GED_AI_* présente ou GED_AI_API_KEY : valable partout', async () => {
        expect(await keyOf(row({ mode: 1, endpoint: 'http://x', apiKeyRef: 'GED_AI_K' }), { GED_AI_K: 'v' })).toBe(true);
        expect(await keyOf(row({ mode: 2, provider: 'mistral' }), { GED_AI_API_KEY: 'v' })).toBe(true);
        expect(await keyOf(row({ mode: 2, apiKeyRef: 'GED_AI_K' }), {})).toBe(false);
      });

      it('apiKeyRef OPENAI_API_KEY hors cloud openai / api.openai.com : false même avec GED_AI_API_KEY', async () => {
        const env = { OPENAI_API_KEY: 'sk-x', GED_AI_API_KEY: 'k' };
        const ref = 'OPENAI_API_KEY';
        expect(await keyOf(row({ mode: 1, endpoint: 'http://x', apiKeyRef: ref }), env)).toBe(false);
        expect(await keyOf(row({ mode: 2, provider: 'mistral', apiKeyRef: ref }), env)).toBe(false);
        expect(
          await keyOf(row({ mode: 2, provider: 'openai', endpoint: 'https://api.mistral.ai/v1', apiKeyRef: ref }), env),
        ).toBe(false);
        expect(
          await keyOf(row({ mode: 2, provider: 'openai', endpoint: 'http://api.openai.com', apiKeyRef: ref }), env),
        ).toBe(false);
      });

      it('cloud openai https://api.openai.com + OPENAI_API_KEY : true', async () => {
        const r = row({ mode: 2, provider: 'openai', endpoint: 'https://api.openai.com', apiKeyRef: 'OPENAI_API_KEY' });
        expect(await keyOf(r, { OPENAI_API_KEY: 'sk-x' })).toBe(true);
      });

      it('OPENAI_API_KEY vide : non configurée', async () => {
        expect(await keyOf(row({ mode: 2 }), { OPENAI_API_KEY: '  ' })).toBe(false);
      });

      it('variable référencée absente ou vide : non configurée ; sans référence, GED_AI_API_KEY sert de repli', async () => {
        expect(await keyOf(row({ mode: 2, apiKeyRef: 'GED_AI_API_KEY' }), { GED_AI_API_KEY: '' })).toBe(false);
        expect(await keyOf(row(), { GED_AI_API_KEY: 'valeur' })).toBe(true);
      });
    });

    it('convertit le seuil Decimal en number', async () => {
      const { service, as } = setup(row({ mode: 1, endpoint: 'http://x', autoApplyThreshold: new Prisma.Decimal('0.85') }));
      const eff = await as(TENANT_A, () => service.getEffective());
      expect(eff.autoApplyThreshold).toBe(0.85);
      expect(typeof eff.autoApplyThreshold).toBe('number');
    });

    it('endpoint local : repli sur GED_AI_LOCAL_ENDPOINT quand la base n’en porte pas', async () => {
      const { service, as } = setup(row({ mode: 1 }), { GED_AI_LOCAL_ENDPOINT: 'http://ollama:11434' });
      await expect(as(TENANT_A, () => service.getEffective())).resolves.toMatchObject({
        endpoint: 'http://ollama:11434',
      });
    });
  });
});
