// Campagne d'étanchéité — module `audit` : toute écriture du journal est rattachée au tenant du
// contexte ; une référence d'acteur d'un autre tenant est refusée ; les lectures ne voient que les
// entrées du tenant.
import { AuditService } from '../../modules/audit/audit.service';
import { describeCampaign, expectIndistinguishable } from './harness/index.fake';

describeCampaign({ module: 'audit', title: 'journal d’audit', modules: [] }, (c) => {
  c.scenario('ecriture', 'les entrées écrites restent dans le tenant', async (s) => {
    const audit = s.get(AuditService);
    const prisma = s.capp.prisma;
    await s.bothWays(async ({ self, other }) => {
      const ref = `campagne:${s.world.tag}:${self.key}`;
      const countOf = (tenant: typeof self) =>
        s.asTenant(tenant, async () => ({
          data: await prisma.dataChangeAudit.count({ where: { objectRef: ref } }),
          nav: await prisma.navigationAudit.count({ where: { url: ref } }),
        }));
      await s.asTenant(self, async () => {
        await audit.record(self.users.admin.auth, { objectRef: ref, newValue: 'valeur' });
        await audit.dataChange({ userGroupId: self.users.admin.userGroupId, objectRef: ref, newValue: 'valeur' });
        await audit.navigation({ userGroupId: self.users.admin.userGroupId, activity: 'consultation', url: ref });
      });
      const mine = await countOf(self);
      const theirs = await countOf(other);
      s.check(2);
      expect(mine).toEqual({ data: 2, nav: 1 });
      expect(theirs).toEqual({ data: 0, nav: 0 });
      const list = await s.asTenant(self, () => prisma.dataChangeAudit.findMany({}));
      s.noLeak(list, other, 'journal des modifications');
      const nav = await s.asTenant(self, () => prisma.navigationAudit.findMany({}));
      s.noLeak(nav, other, 'journal de navigation');
    });
  });

  c.scenario('ecriture', 'acteur d’un autre tenant refusé', async (s) => {
    const audit = s.get(AuditService);
    await s.bothWays(async ({ self, other }) => {
      await expectIndistinguishable(
        (id) => s.asTenant(self, () => audit.dataChange({ userGroupId: id, objectRef: 'campagne', newValue: 'x' })),
        other.users.admin.userGroupId,
      );
      await expectIndistinguishable(
        (id) => s.asTenant(self, () => audit.navigation({ userGroupId: id, activity: 'campagne', url: 'campagne' })),
        other.users.admin.userGroupId,
      );
    });
  });
});
