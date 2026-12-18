import { currentTenantId, runAsTenant } from '@archivage/db';
import { GedAiMode } from '@archivage/types';
import { AiConfigurationError } from './ai-config';
import { applyEmptyFieldsPatch, createAiPipelineDeps } from './ai-pipeline.processor';

describe('applyEmptyFieldsPatch', () => {
  it('un updateMany par champ fourni, filtré sur champ nul', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    await applyEmptyFieldsPatch({ document: { updateMany } } as never, 7, {
      documentTypeId: 10,
      documentDate: '2026-03-15',
      overview: 'Résumé',
    });
    expect(updateMany).toHaveBeenCalledTimes(3);
    expect(updateMany).toHaveBeenNthCalledWith(1, {
      where: { documentId: 7, documentTypeId: null },
      data: { documentTypeId: 10 },
    });
    expect(updateMany).toHaveBeenNthCalledWith(2, {
      where: { documentId: 7, documentDate: null },
      data: { documentDate: new Date('2026-03-15T00:00:00Z') },
    });
    expect(updateMany).toHaveBeenNthCalledWith(3, {
      where: { documentId: 7, overview: null },
      data: { overview: 'Résumé' },
    });
  });

  it('patch vide : aucune écriture ; champ partiel : une seule', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 0 });
    const prisma = { document: { updateMany } } as never;
    await applyEmptyFieldsPatch(prisma, 1, {});
    expect(updateMany).not.toHaveBeenCalled();
    await applyEmptyFieldsPatch(prisma, 1, { overview: 'x' });
    expect(updateMany).toHaveBeenCalledTimes(1);
  });
});

describe('createAiPipelineDeps', () => {
  const build = () => {
    const prisma = {
      gedAiSetting: { findUnique: jest.fn().mockResolvedValue(null) },
      gedAiMaskingRule: { findMany: jest.fn().mockResolvedValue([]) },
      gedAiDecision: { create: jest.fn().mockResolvedValue({ gedAiDecisionId: 5n }) },
      document: { findUnique: jest.fn(), updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      documentType: { findMany: jest.fn() },
    };
    return { prisma, deps: createAiPipelineDeps(prisma as never, {}) };
  };

  it('loadDocument : textes OCR de la version courante, dans l’ordre', async () => {
    const { prisma, deps } = build();
    prisma.document.findUnique.mockResolvedValue({
      versions: [{ files: [{ ocrText: 'p1' }, { ocrText: null }] }],
    });
    expect(await deps.loadDocument(3)).toEqual({ ocrTexts: ['p1', null] });
    expect(prisma.document.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { documentId: 3 } }),
    );
  });

  it('loadDocument : document absent => null ; sans version => liste vide', async () => {
    const { prisma, deps } = build();
    prisma.document.findUnique.mockResolvedValueOnce(null);
    expect(await deps.loadDocument(3)).toBeNull();
    prisma.document.findUnique.mockResolvedValueOnce({ versions: [] });
    expect(await deps.loadDocument(3)).toEqual({ ocrTexts: [] });
  });

  it('listDocumentTypes : types actifs convertis en {id, label}', async () => {
    const { prisma, deps } = build();
    prisma.documentType.findMany.mockResolvedValue([{ documentTypeId: 10, label: 'Facture' }]);
    expect(await deps.listDocumentTypes()).toEqual([{ id: 10, label: 'Facture' }]);
  });

  it('loadConfig : IA désactivée sans ligne, même avec OPENAI_API_KEY', async () => {
    const { prisma } = build();
    const deps = createAiPipelineDeps(prisma as never, { OPENAI_API_KEY: 'sk' });
    expect((await runAsTenant(1, () => deps.loadConfig())).mode).toBe(GedAiMode.Desactivee);
  });

  it('loadConfig : configuration interdite => AiConfigurationError', async () => {
    const { prisma } = build();
    prisma.gedAiSetting.findUnique.mockResolvedValue({
      mode: 1,
      provider: 'ollama',
      model: 'm',
      endpoint: 'http://ia.local/v1',
      apiKeyRef: 'OPENAI_API_KEY',
      maskingEnabled: true,
      autoApplyThreshold: null,
      timeoutSeconds: 30,
    });
    const deps = createAiPipelineDeps(prisma as never, { OPENAI_API_KEY: 'sk' });
    await expect(runAsTenant(1, () => deps.loadConfig())).rejects.toBeInstanceOf(AiConfigurationError);
  });

  it('writeDecision et applyDocumentPatch délèguent à Prisma', async () => {
    const { prisma, deps } = build();
    expect(await deps.loadMaskingRules()).toEqual([]);
    await deps.applyDocumentPatch(2, { overview: 'o' });
    expect(prisma.document.updateMany).toHaveBeenCalledTimes(1);
  });
});

describe('createAiPipelineDeps — isolation entre deux tenants', () => {
  const docs: Record<number, Record<number, { ocrText: string }>> = {
    1: { 10: { ocrText: 'texte A' } },
    2: { 20: { ocrText: 'texte B' } },
  };
  const rulesByTenant: Record<number, Array<{ kind: number; pattern: string; replacement: string }>> = {
    1: [{ kind: 1, pattern: 'ALPHA', replacement: '[A]' }],
    2: [{ kind: 1, pattern: 'BETA', replacement: '[B]' }],
  };

  const build = () => {
    // Le faux rend ce que l'extension du socle rendrait : seulement les lignes du tenant du contexte.
    const prisma = {
      gedAiSetting: { findUnique: jest.fn().mockResolvedValue(null) },
      gedAiMaskingRule: {
        findMany: jest.fn(() => Promise.resolve(rulesByTenant[currentTenantId()] ?? [])),
      },
      gedAiDecision: {
        create: jest.fn(({ data }: { data: Record<string, unknown> }) => {
          expect(data).not.toHaveProperty('tenantId'); // posé par l'extension, jamais par le worker
          return Promise.resolve({ gedAiDecisionId: 5n });
        }),
      },
      document: {
        findUnique: jest.fn(({ where }: { where: { documentId: number } }) => {
          const d = docs[currentTenantId()]?.[where.documentId];
          return Promise.resolve(d ? { versions: [{ files: [{ ocrText: d.ocrText }] }] } : null);
        }),
        updateMany: jest.fn(),
      },
      documentType: { findMany: jest.fn().mockResolvedValue([]) },
    };
    return { prisma, deps: createAiPipelineDeps(prisma as never, {}) };
  };

  it('un document d’un autre tenant est introuvable (même résultat qu’un document inexistant)', async () => {
    const { deps } = build();
    expect(await runAsTenant(1, () => deps.loadDocument(10))).toEqual({ ocrTexts: ['texte A'] });
    const autreTenant = await runAsTenant(1, () => deps.loadDocument(20));
    const inexistant = await runAsTenant(1, () => deps.loadDocument(999));
    expect(autreTenant).toBeNull();
    expect(autreTenant).toEqual(inexistant);
  });

  it('les règles de masquage sont celles du tenant du job, sans cache entre jobs', async () => {
    const { deps } = build();
    expect(await runAsTenant(1, () => deps.loadMaskingRules())).toEqual([
      { kind: 1, pattern: 'ALPHA', replacement: '[A]' },
    ]);
    expect(await runAsTenant(2, () => deps.loadMaskingRules())).toEqual([
      { kind: 1, pattern: 'BETA', replacement: '[B]' },
    ]);
    expect(await runAsTenant(1, () => deps.loadMaskingRules())).toEqual([
      { kind: 1, pattern: 'ALPHA', replacement: '[A]' },
    ]);
  });

  it('le journal des décisions s’écrit sans identifiant de tenant (posé par le contexte)', async () => {
    const { deps, prisma } = build();
    await runAsTenant(2, () =>
      deps.writeDecision({
        documentId: 20,
        task: 0,
        mode: 1,
        provider: null,
        model: 'm',
        promptVersion: 'v1',
        sentText: 'x',
        inputMasked: true,
        output: null,
        confidence: null,
        status: 0,
        promptTokens: null,
        completionTokens: null,
        durationMs: null,
        errorMessage: null,
      }),
    );
    expect(prisma.gedAiDecision.create).toHaveBeenCalledTimes(1);
  });
});
