import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma, getTenantContext } from '@archivage/db';
import type { GedAiSetting } from '@prisma/client';
import { updateOperatorAiSettingsSchema } from './tenant-ai-operator.dto';
import { TenantAiOperatorService } from './tenant-ai-operator.service';

const actor = { accountId: 99, label: 'Opé' };
const SECRET_VALUE = 'sk-valeur-secrete-jamais-visible';

function defaultRow(tenantId: number, over: Partial<GedAiSetting> = {}): GedAiSetting {
  return {
    gedAiSettingId: tenantId * 10,
    tenantId,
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
    updatedAt: new Date('2026-12-01T10:00:00Z'),
    updatedBy: null,
    ...over,
  };
}

function setup(rows: GedAiSetting[] = [], tenants = [1, 2]) {
  const store = new Map<number, GedAiSetting>(rows.map((r) => [r.tenantId, r]));
  const contexts: (number | undefined)[] = [];
  const track = () => contexts.push(getTenantContext()?.tenantId);
  const gedAiSetting = {
    findUnique: jest.fn(({ where }: { where: { tenantId: number } }) => {
      track();
      return Promise.resolve(store.get(where.tenantId) ?? null);
    }),
    upsert: jest.fn(
      ({ where, create, update }: { where: { tenantId: number }; create: Partial<GedAiSetting>; update: Record<string, unknown> }) => {
        track();
        const cur = store.get(where.tenantId);
        const dec = (d: Record<string, unknown>) =>
          d.autoApplyThreshold == null ? d : { ...d, autoApplyThreshold: new Prisma.Decimal(d.autoApplyThreshold as number) };
        const next = cur
          ? { ...cur, ...dec(update) }
          : { ...defaultRow(where.tenantId), ...dec(create as Record<string, unknown>) };
        store.set(where.tenantId, next as GedAiSetting);
        return Promise.resolve(next);
      },
    ),
  };
  const base = {
    tenant: { findUnique: jest.fn(({ where }: { where: { tenantId: number } }) => Promise.resolve(tenants.includes(where.tenantId) ? { tenantId: where.tenantId } : null)) },
    gedAiSetting,
  };
  // Tout autre modèle (donc tout autre modèle tenant) lève.
  const prisma = new Proxy(base, {
    get(target, prop) {
      if (prop in target) return target[prop as keyof typeof target];
      if (prop === 'then') return undefined;
      throw new Error(`modèle non autorisé : ${String(prop)}`);
    },
  });
  const audit = { record: jest.fn().mockResolvedValue(undefined) };
  const service = new TenantAiOperatorService(prisma as never, audit as never);
  return { service, store, audit, gedAiSetting, contexts };
}

const parse = (body: unknown) => updateOperatorAiSettingsSchema.parse(body);

describe('TenantAiOperatorService', () => {
  it('get : valeurs par défaut sans ligne, sans écrire', async () => {
    const { service, gedAiSetting } = setup();
    const view = await service.get(1);
    expect(view).toMatchObject({ tenantId: 1, mode: 0, maskingEnabled: true, provider: null, operatorConfigured: false });
    expect(gedAiSetting.upsert).not.toHaveBeenCalled();
  });

  it('refuse un tenant inexistant (404) ou un identifiant invalide', async () => {
    const { service, audit } = setup();
    await expect(service.get(404)).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.update(404, parse({ provider: 'openai' }), actor)).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.update(-1, parse({}), actor)).rejects.toBeInstanceOf(NotFoundException);
    expect(audit.record).not.toHaveBeenCalled();
  });

  it('premier enregistrement envoyé deux fois : réessaie au lieu d’échouer', async () => {
    const { service, gedAiSetting, store } = setup();
    gedAiSetting.upsert.mockImplementationOnce(() => Promise.reject(Object.assign(new Error('unique'), { code: 'P2002' })));
    await service.update(1, parse({ provider: 'openai' }), actor);
    expect(gedAiSetting.upsert).toHaveBeenCalledTimes(2);
    expect(store.get(1)).toMatchObject({ provider: 'openai' });
  });

  it('crée la ligne du tenant avec les valeurs de départ', async () => {
    const { service, store } = setup();
    const view = await service.update(1, parse({ provider: 'openai', endpoint: 'https://api.openai.com', apiKeyRef: 'GED_AI_API_KEY' }), actor);
    expect(store.get(1)).toMatchObject({ mode: 0, maskingEnabled: true, provider: 'openai' });
    expect(view).toMatchObject({ mode: 0, maskingEnabled: true, operatorConfigured: true, apiKeyRef: 'GED_AI_API_KEY' });
  });

  it('mise à jour partielle : ne touche ni mode ni masquage ni les autres champs', async () => {
    const { service, store, gedAiSetting } = setup([defaultRow(1, { mode: 2, provider: 'openai', model: 'm1', maskingEnabled: true })]);
    await service.update(1, parse({ model: 'm2', autoApplyThreshold: 0.9 }), actor);
    const call = gedAiSetting.upsert.mock.calls[0]![0];
    expect(Object.keys(call.update).sort()).toEqual(['autoApplyThreshold', 'model']);
    expect(store.get(1)).toMatchObject({ mode: 2, provider: 'openai', model: 'm2' });
  });

  it('refuse un endpoint dont le résultat est invalide, sans écrire ni tracer', async () => {
    const { service, gedAiSetting, audit } = setup([defaultRow(1, { mode: 2, provider: 'openai' })]);
    await expect(service.update(1, parse({ endpoint: 'http://llm.example.org' }), actor)).rejects.toBeInstanceOf(BadRequestException);
    expect(gedAiSetting.upsert).not.toHaveBeenCalled();
    expect(audit.record).not.toHaveBeenCalled();
  });

  it('accepte http sur la boucle locale en cloud', async () => {
    const { service } = setup([defaultRow(1, { mode: 2, provider: 'openai' })]);
    await expect(service.update(1, parse({ endpoint: 'http://localhost:8080' }), actor)).resolves.toBeDefined();
  });

  it('mode local : retirer l’endpoint est refusé (400)', async () => {
    const { service, store } = setup([defaultRow(1, { mode: 1, endpoint: 'http://ollama:11434' })]);
    await expect(service.update(1, parse({ endpoint: null }), actor)).rejects.toBeInstanceOf(BadRequestException);
    expect(store.get(1)!.endpoint).toBe('http://ollama:11434');
  });

  it('retire l’endpoint quand le mode n’est pas local', async () => {
    const { service, store } = setup([defaultRow(1, { endpoint: 'https://a.example.org' })]);
    await service.update(1, parse({ endpoint: '' }), actor);
    expect(store.get(1)!.endpoint).toBeNull();
  });

  it('accepte un endpoint interne mais le signale dans la trace', async () => {
    const { service, audit } = setup();
    await service.update(1, parse({ endpoint: 'http://10.0.0.5:11434' }), actor);
    expect(audit.record.mock.calls[0]![0].details).toMatchObject({ internalEndpoint: true });
  });

  it('trace : noms de champs seulement, sans référence ni valeur de clé', async () => {
    process.env.GED_AI_API_KEY = SECRET_VALUE;
    try {
      const { service, audit } = setup();
      const view = await service.update(1, parse({ provider: 'openai', apiKeyRef: 'GED_AI_API_KEY', endpoint: 'https://api.openai.com' }), actor);
      const entry = audit.record.mock.calls[0]![0];
      expect(entry).toMatchObject({
        actorAccountId: 99,
        action: 'tenant.ai_settings.update',
        objectType: 'tenant',
        objectId: 1,
        tenantId: 1,
      });
      expect(entry.details.fields.sort()).toEqual(['apiKeyRef', 'endpoint', 'provider']);
      expect(entry.details).not.toHaveProperty('internalEndpoint');
      const dump = JSON.stringify([entry, view]);
      expect(dump).not.toContain(SECRET_VALUE);
      expect(JSON.stringify(entry)).not.toContain('"GED_AI_API_KEY"');
    } finally {
      delete process.env.GED_AI_API_KEY;
    }
  });

  it('écrit et lit toujours sous le contexte du tenant visé, sans toucher un autre modèle tenant', async () => {
    const { service, contexts } = setup();
    await service.get(2);
    await service.update(2, parse({ provider: 'mistral' }), actor);
    expect(contexts.length).toBeGreaterThan(0);
    expect(contexts.every((c) => c === 2)).toBe(true);
  });

  it('isolation : modifier A ne change pas B', async () => {
    const { service, store } = setup([defaultRow(1, { provider: 'a' }), defaultRow(2, { provider: 'b' })]);
    await service.update(1, parse({ provider: 'a2', model: 'x' }), actor);
    expect(store.get(2)).toMatchObject({ provider: 'b', model: null });
    expect((await service.get(2)).provider).toBe('b');
  });
});

describe('updateOperatorAiSettingsSchema', () => {
  it.each([
    [{ mode: 1 }],
    [{ maskingEnabled: false }],
    [{ foo: 1 }],
    [{ apiKeyRef: 'JWT_SECRET' }],
    [{ apiKeyRef: 'sk-abcdef' }],
    [{ embeddingDimension: 768 }],
    [{ endpoint: 'ftp://x.org' }],
    [{ endpoint: 'https://user:pw@x.org' }],
    [{ endpoint: 'pas une url' }],
    [{ timeoutSeconds: 0 }],
    [{ timeoutSeconds: 601 }],
    [{ autoApplyThreshold: 1.5 }],
    [{ model: 'x'.repeat(201) }],
  ])('refuse %j', (body) => {
    expect(updateOperatorAiSettingsSchema.safeParse(body).success).toBe(false);
  });

  it('accepte un corps valide et annule les chaînes vides', () => {
    const out = updateOperatorAiSettingsSchema.parse({ provider: ' openai ', model: '', embeddingDimension: 1024, autoApplyThreshold: null });
    expect(out).toEqual({ provider: 'openai', model: null, embeddingDimension: 1024, autoApplyThreshold: null });
  });
});
