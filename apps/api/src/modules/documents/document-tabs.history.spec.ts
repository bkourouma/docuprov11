import { DocumentTabsService } from './document-tabs.service';

/** Historique d'un document : les valeurs d'audit de version sont rendues en phrases. */
describe('DocumentTabsService.listHistory', () => {
  const row = (id: number, newValue: string) => ({
    dataChangeAuditId: id,
    changedAt: new Date(Date.UTC(2026, 0, id)),
    newValue,
    oldValue: null,
    actorFullName: 'Personne Test',
    auditAction: { description: 'Modification' },
    userGroup: null,
  });

  it('dit la version créée ou restaurée, sans code technique', async () => {
    const prisma = {
      document: { findFirst: async () => ({ documentId: 1 }), findUnique: async () => ({ documentId: 1 }) },
      dataChangeAudit: {
        findMany: async () => [row(2, 'version-restored:v3from:v1'), row(1, 'version-created:v2')],
      },
      navigationAudit: { findMany: async () => [] },
    };
    const service = new DocumentTabsService(prisma as never, {} as never, {} as never);
    jest.spyOn(service as never, 'assertDocument').mockResolvedValue(undefined as never);

    const history = await service.listHistory(1);

    expect(history.map((e) => [e.action, e.details])).toEqual([
      ['Version 1 restaurée (devenue la version 3)', null],
      ['Version 2 créée', null],
    ]);
  });
});
