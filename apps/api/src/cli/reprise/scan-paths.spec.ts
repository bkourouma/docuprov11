import { join, resolve } from 'node:path';

import { planScanRewrite } from './scan-paths';

const ROOT = resolve('archives-test');

describe('réécriture des chemins des scans', () => {
  it('range les scans sous le dossier du tenant sans toucher aux autres chemins', () => {
    const plan = planScanRewrite(
      [
        { id: 1, filePath: join(ROOT, '_courriers-scans', 'a.pdf') },
        { id: 2, filePath: join(ROOT, '_courriers-scans', 'sous', 'b.png') },
        { id: 3, filePath: join(ROOT, '1', '_courriers-scans', 'c.pdf') },
        { id: 4, filePath: null },
        { id: 5, filePath: join(resolve('ailleurs'), 'd.pdf') },
        { id: 6, filePath: '  ' },
      ],
      ROOT,
      1,
    );
    expect(plan.updates).toEqual([
      { id: 1, from: join(ROOT, '_courriers-scans', 'a.pdf'), to: join(ROOT, '1', '_courriers-scans', 'a.pdf') },
      { id: 2, from: join(ROOT, '_courriers-scans', 'sous', 'b.png'), to: join(ROOT, '1', '_courriers-scans', 'sous', 'b.png') },
    ]);
    expect(plan).toMatchObject({ alreadyNew: 1, withoutPath: 2, outsideLegacyDir: 1 });
  });

  it('est idempotent : rejouer le plan sur les nouveaux chemins ne change rien', () => {
    const first = planScanRewrite([{ id: 1, filePath: join(ROOT, '_courriers-scans', 'a.pdf') }], ROOT, 1);
    const second = planScanRewrite([{ id: 1, filePath: first.updates[0]!.to }], ROOT, 1);
    expect(second.updates).toHaveLength(0);
    expect(second.alreadyNew).toBe(1);
  });
});
