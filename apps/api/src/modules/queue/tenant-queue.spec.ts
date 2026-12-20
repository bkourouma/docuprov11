import {
  runAsPlatform,
  runAsTenant,
  TenantContextMissingError,
  TenantViolationError,
} from '@archivage/db';
import type { Queue } from 'bullmq';
import { stampTenantData, withTenantStamp } from './tenant-queue';

function fakeQueue() {
  const added: Array<{ name: string; data: unknown }> = [];
  const queue = {
    add: jest.fn(async (name: string, data: unknown) => {
      added.push({ name, data });
    }),
    addBulk: jest.fn(async (jobs: Array<{ name: string; data: unknown }>) => {
      for (const j of jobs) added.push({ name: j.name, data: j.data });
    }),
  };
  return { queue: queue as unknown as Queue, added };
}

describe('stampTenantData', () => {
  it('ajoute le tenant du contexte courant', () => {
    expect(runAsTenant(3, () => stampTenantData({ batchId: 5 }))).toEqual({ batchId: 5, tenantId: 3 });
  });

  it('accepte une donnée absente', () => {
    expect(runAsTenant(3, () => stampTenantData(undefined))).toEqual({ tenantId: 3 });
  });

  it('refuse hors contexte tenant sans tenant explicite', () => {
    expect(() => stampTenantData({ a: 1 })).toThrow(TenantContextMissingError);
    expect(() => runAsPlatform(() => stampTenantData({ a: 1 }))).toThrow(TenantContextMissingError);
  });

  it('accepte un tenant explicite hors contexte, refuse un tenant différent du contexte', () => {
    expect(stampTenantData({ tenantId: 4 })).toEqual({ tenantId: 4 });
    expect(() => runAsTenant(3, () => stampTenantData({ tenantId: 4 }))).toThrow(TenantViolationError);
    expect(runAsTenant(4, () => stampTenantData({ tenantId: 4 }))).toEqual({ tenantId: 4 });
  });

  it('refuse un identifiant de tenant invalide', () => {
    for (const bad of [0, -1, 1.5, '2', null]) {
      expect(() => stampTenantData({ tenantId: bad })).toThrow(TypeError);
    }
  });
});

describe('withTenantStamp', () => {
  it('estampille add et addBulk avec le tenant du contexte, deux tenants distincts', async () => {
    const { queue, added } = fakeQueue();
    withTenantStamp(queue);
    await runAsTenant(1, () => queue.add('x', { n: 1 }));
    await runAsTenant(2, () => queue.addBulk([{ name: 'y', data: { n: 2 } }]));
    expect(added).toEqual([
      { name: 'x', data: { n: 1, tenantId: 1 } },
      { name: 'y', data: { n: 2, tenantId: 2 } },
    ]);
  });

  it('refuse d’enfiler hors contexte', () => {
    const { queue } = fakeQueue();
    withTenantStamp(queue);
    expect(() => queue.add('x', { n: 1 })).toThrow(TenantContextMissingError);
  });

  it('est idempotent', async () => {
    const { queue, added } = fakeQueue();
    withTenantStamp(withTenantStamp(queue));
    await runAsTenant(1, () => queue.add('x', {}));
    expect(added).toEqual([{ name: 'x', data: { tenantId: 1 } }]);
  });
});
