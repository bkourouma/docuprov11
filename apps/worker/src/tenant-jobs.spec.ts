import { currentTenantId, runAsTenant, TenantContextMissingError, TenantViolationError } from '@archivage/db';
import { Job } from 'bullmq';
import {
  enqueueForActiveTenants,
  forEachActiveTenant,
  isTenantActive,
  MissingJobTenantError,
  readJobTenantId,
  resetTenantStatusCache,
  stampTenantData,
  tenantArchivesPath,
  tenantProcessor,
  withTenantStamp,
  type TenantLister,
} from './tenant-jobs';

function fakeClient(rows: Array<{ tenantId: number; status: string }>): TenantLister {
  return {
    tenant: {
      findMany: jest.fn(async (args) =>
        rows.filter((r) => r.status === args.where.status).map((r) => ({ tenantId: r.tenantId })),
      ),
      findUnique: jest.fn(async (args) => {
        const row = rows.find((r) => r.tenantId === args.where.tenantId);
        return row ? { status: row.status } : null;
      }),
    },
  };
}

const job = (data: unknown, name = 'j') => ({ id: '1', name, data }) as unknown as Job<{ tenantId?: number }>;

beforeEach(() => resetTenantStatusCache());

describe('readJobTenantId', () => {
  it('lit un identifiant valide, rejette le reste', () => {
    expect(readJobTenantId({ tenantId: 4 })).toBe(4);
    for (const bad of [null, undefined, {}, { tenantId: 0 }, { tenantId: '1' }, { tenantId: 1.2 }]) {
      expect(readJobTenantId(bad)).toBeNull();
    }
  });
});

describe('tenantProcessor', () => {
  const client = fakeClient([
    { tenantId: 1, status: 'active' },
    { tenantId: 2, status: 'suspended' },
  ]);

  it('exécute le traitement dans le contexte du tenant du job', async () => {
    const seen: number[] = [];
    const run = tenantProcessor(async () => {
      seen.push(currentTenantId());
      return 'ok';
    }, { client });
    await expect(run(job({ tenantId: 1 }))).resolves.toBe('ok');
    expect(seen).toEqual([1]);
  });

  it('refuse un job sans tenant (non rejouable)', async () => {
    const run = tenantProcessor(async () => 'ok', { client });
    await expect(run(job({}))).rejects.toBeInstanceOf(MissingJobTenantError);
  });

  it('ignore un job d’un tenant suspendu ou inconnu, sans exécuter le traitement', async () => {
    const fn = jest.fn(async () => 'ok');
    const run = tenantProcessor(fn, { client });
    await expect(run(job({ tenantId: 2 }))).resolves.toEqual({ skippedTenant: 'suspended' });
    await expect(run(job({ tenantId: 99 }))).resolves.toEqual({ skippedTenant: 'suspended' });
    expect(fn).not.toHaveBeenCalled();
  });
});

describe('isTenantActive', () => {
  it('met l’état en cache brièvement', async () => {
    const client = fakeClient([{ tenantId: 1, status: 'active' }]);
    let t = 0;
    await isTenantActive(1, client, () => t);
    await isTenantActive(1, client, () => t + 1000);
    expect(client.tenant.findUnique).toHaveBeenCalledTimes(1);
    t = 60_000;
    await isTenantActive(1, client, () => t);
    expect(client.tenant.findUnique).toHaveBeenCalledTimes(2);
  });
});

describe('forEachActiveTenant', () => {
  const client = fakeClient([
    { tenantId: 1, status: 'active' },
    { tenantId: 2, status: 'suspended' },
    { tenantId: 3, status: 'active' },
  ]);

  it('parcourt les tenants actifs seulement, chacun dans son contexte', async () => {
    const seen: number[] = [];
    const res = await forEachActiveTenant(async (id) => {
      seen.push(currentTenantId());
      return id;
    }, { client });
    expect(seen).toEqual([1, 3]);
    expect(res.map((r) => r.ok)).toEqual([true, true]);
  });

  it('l’échec d’un tenant n’interrompt pas les autres', async () => {
    const errors: number[] = [];
    const res = await forEachActiveTenant(
      async (id) => {
        if (id === 1) throw new Error('boom');
        return id;
      },
      { client, onError: (id) => errors.push(id) },
    );
    expect(res).toEqual([
      { tenantId: 1, ok: false, error: 'boom' },
      { tenantId: 3, ok: true, value: 3 },
    ]);
    expect(errors).toEqual([1]);
  });
});

describe('enqueueForActiveTenants', () => {
  it('enfile un job par tenant actif avec un jobId propre au tenant', async () => {
    const client = fakeClient([
      { tenantId: 1, status: 'active' },
      { tenantId: 2, status: 'suspended' },
      { tenantId: 3, status: 'active' },
    ]);
    const add = jest.fn(async (..._a: unknown[]) => undefined);
    const ids = await enqueueForActiveTenants({ add }, 'sweep', { jobIdPrefix: 'p', client });
    expect(ids).toEqual([1, 3]);
    expect(add.mock.calls.map((c) => [c[1], (c[2] as { jobId: string }).jobId])).toEqual([
      [{ tenantId: 1 }, 'p-t1'],
      [{ tenantId: 3 }, 'p-t3'],
    ]);
  });

  it('produit des jobId acceptés par la validation d’options de BullMQ (pas de deux-points)', async () => {
    const client = fakeClient([{ tenantId: 12, status: 'active' }]);
    const add = jest.fn(async (..._a: unknown[]) => undefined);
    await enqueueForActiveTenants({ add }, 'sweep', { jobIdPrefix: 'ged-embedding-sweep', client });
    const opts = add.mock.calls[0]?.[2] as { jobId: string };
    expect(opts.jobId).toBe('ged-embedding-sweep-t12');
    // Validation réelle de BullMQ (celle que `Queue.add` applique avant d'écrire dans Redis).
    const validate = (Job.prototype as unknown as { validateOptions(d: unknown): void }).validateOptions;
    expect(() => validate.call({ name: 'sweep', opts }, {})).not.toThrow();
    expect(() => validate.call({ name: 'sweep', opts: { jobId: 'p:1' } }, {})).toThrow(/cannot contain/);
  });
});

describe('stampTenantData / withTenantStamp (worker)', () => {
  it('hérite du tenant du contexte, refuse hors contexte et tenant discordant', async () => {
    expect(runAsTenant(5, () => stampTenantData({ a: 1 }))).toEqual({ a: 1, tenantId: 5 });
    expect(() => stampTenantData({ a: 1 })).toThrow(TenantContextMissingError);
    expect(() => runAsTenant(5, () => stampTenantData({ tenantId: 6 }))).toThrow(TenantViolationError);
    const added: unknown[] = [];
    const q = { add: async (_n: string, d: unknown) => void added.push(d) };
    withTenantStamp(q);
    await runAsTenant(7, () => q.add('x', { a: 1 }));
    expect(added).toEqual([{ a: 1, tenantId: 7 }]);
  });
});

describe('tenantArchivesPath', () => {
  it('range sous ARCHIVES_PATH/<tenantId>', () => {
    expect(tenantArchivesPath('/archives', 3).replace(/\\/g, '/')).toBe('/archives/3');
  });
});
