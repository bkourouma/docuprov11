// Campagne d'étanchéité — module `roles` : liste, création, mise à jour (permissions de menu),
// suppression, comptage des membres. Deux tenants portent des rôles de MÊME nom : rien ne passe
// de l'un à l'autre, ni le nom, ni les permissions de menu, ni le nombre de membres.
import { TenantForeignKeyError } from '@archivage/db';
import { RolesController } from '../../modules/roles/roles.controller';
import { RolesModule } from '../../modules/roles/roles.module';
import { RolesService } from '../../modules/roles/roles.service';
import {
  describeCampaign,
  expectIndistinguishable,
  expectIndistinguishableHttp,
  outcomeOf,
  responseBody,
  type Scenario,
  type TenantWorld,
} from './harness/index.fake';
import { probeForeignRoutes, withExtras } from './helpers-b.fake';

let seq = 0;
const unique = (prefix: string): string => `${prefix}${Date.now().toString(36)}${(seq++).toString(36)}`;

describeCampaign({ module: 'roles', title: 'rôles et permissions de menu', modules: [RolesModule] }, (c) => {
  const menusOf = (s: Scenario, tenant: TenantWorld, roleId: number) =>
    s.asTenant(tenant, () =>
      s.capp.prisma.roleMenuPermission.findMany({ where: { roleId }, select: { menuKey: true }, orderBy: { menuKey: 'asc' } }),
    );

  c.scenario('liste', 'liste des rôles : uniquement ceux du tenant, mêmes noms dans les deux', async (s) => {
    const roles = s.get(RolesService);
    await s.bothWays(async ({ self, other }) => {
      const rows = await s.asTenant(self, () => roles.listRoles());
      s.noLeak(rows, other, 'liste des rôles');
      s.check(3);
      expect(rows.map((r) => r.roleId)).toContain(self.role.roleId);
      expect(rows.map((r) => r.roleId)).not.toContain(other.role.roleId);
      // Même nom des deux côtés : seul l'identifiant les distingue.
      expect(rows.filter((r) => r.name === self.role.name)).toHaveLength(1);
    });
  });

  c.scenario('lecture', 'détail d’un rôle d’un autre tenant', async (s) => {
    const roles = s.get(RolesService);
    await s.bothWays(async ({ self, other }) => {
      const own = await s.asTenant(self, () => roles.getRole(self.role.roleId));
      s.noLeak(own, other, 'détail du rôle');
      await expectIndistinguishable((id) => s.asTenant(self, () => roles.getRole(id)), other.role.roleId);
    });
  });

  c.scenario('liste', 'comptage des membres d’un rôle : ceux du tenant seulement', async (s) => {
    const roles = s.get(RolesService);
    await s.bothWays(async ({ self, other }) => {
      const own = await s.asTenant(self, () => roles.getRole(self.role.roleId));
      const members = await s.asTenant(self, () =>
        s.capp.prisma.appUser.count({ where: { roleId: self.role.roleId } }),
      );
      s.check(2);
      expect(own.userCount).toBe(members);
      expect(own.userCount).toBe(2);
      // Une appartenance de l'autre tenant ne peut pas porter le rôle de celui-ci : la base ou le
      // client étendu refuse la ligne ; si elle était écrite, elle ne serait pas comptée.
      await withExtras(s, async (x) => {
        const attempt = await x.member(other, { roleId: self.role.roleId }).then(
          () => 'written',
          (error: unknown) => (error instanceof TenantForeignKeyError ? 'refused' : 'refused-by-database'),
        );
        s.check();
        expect(attempt).toBe('refused');
        const after = await s.asTenant(self, () => roles.getRole(self.role.roleId));
        s.check();
        expect(after.userCount).toBe(2);
      });
    });
  });

  c.scenario('ecriture', 'création : un nom pris seulement dans l’autre tenant est libre', async (s) => {
    const roles = s.get(RolesService);
    await s.bothWays(async ({ self, other }) => {
      const name = unique('Rôle propre ');
      const theirs = await s.asTenant(other, () => roles.createRole({ name, menuKeys: [] }));
      const mine = await s.asTenant(self, () => roles.createRole({ name, menuKeys: [] }));
      s.check(3);
      expect(mine.roleId).not.toBe(theirs.roleId);
      // Dans le même tenant, le même nom est refusé : la réponse ne dépend pas de l'autre tenant.
      const dup = await outcomeOf(() => s.asTenant(self, () => roles.createRole({ name, menuKeys: [] })));
      expect(dup.status).toBe(409);
      const dupOther = await outcomeOf(() => s.asTenant(other, () => roles.createRole({ name, menuKeys: [] })));
      expect(dupOther).toEqual(dup);
      const list = await s.asTenant(self, () => roles.listRoles());
      s.noLeak(list, other, 'liste après création');
    });
  });

  c.scenario('ecriture', 'mise à jour : rôle et permissions de menu d’un autre tenant', async (s) => {
    const roles = s.get(RolesService);
    await s.bothWays(async ({ self, other }) => {
      const menusBefore = await menusOf(s, other, other.role.roleId);
      await expectIndistinguishable(
        (id) => s.asTenant(self, () => roles.updateRole(id, { name: 'Rôle détourné', menuKeys: ['/admin/users', '/admin/roles'] })),
        other.role.roleId,
      );
      const roleAfter = await s.asTenant(other, () => roles.getRole(other.role.roleId));
      s.check(2);
      expect(roleAfter.name).toBe(other.role.name);
      expect(await menusOf(s, other, other.role.roleId)).toEqual(menusBefore);
    });
  });

  c.scenario('ecriture', 'mise à jour des permissions de menu : le remplacement reste dans le tenant', async (s) => {
    const roles = s.get(RolesService);
    await s.bothWays(async ({ self, other }) => {
      const created = await s.asTenant(self, () => roles.createRole({ name: unique('Menus '), menuKeys: ['/search'] }));
      const twin = await s.asTenant(other, () => roles.createRole({ name: unique('Menus '), menuKeys: ['/search'] }));
      await s.asTenant(self, () => roles.updateRole(created.roleId, { menuKeys: ['/archives/communiquer'] }));
      const mine = await menusOf(s, self, created.roleId);
      const theirs = await menusOf(s, other, twin.roleId);
      s.check(2);
      expect(mine.map((m) => m.menuKey)).toEqual(['/archives/communiquer']);
      expect(theirs.map((m) => m.menuKey)).toEqual(['/search']);
    });
  });

  c.scenario('suppression', 'suppression d’un rôle d’un autre tenant, puis d’un rôle propre', async (s) => {
    const roles = s.get(RolesService);
    await s.bothWays(async ({ self, other }) => {
      await expectIndistinguishable((id) => s.asTenant(self, () => roles.deleteRole(id)), other.role.roleId);
      s.check();
      expect(await s.asTenant(other, () => roles.getRole(other.role.roleId))).toBeDefined();

      // Suppression d'un rôle propre et affecté : les membres de l'autre tenant sont intacts.
      await withExtras(s, async (x) => {
        const own = await s.asTenant(self, () => roles.createRole({ name: unique('A supprimer '), menuKeys: [] }));
        const holder = await x.member(self, { roleId: own.roleId });
        const otherBefore = await s.asTenant(other, () => s.capp.prisma.appUser.count({ where: { roleId: other.role.roleId } }));
        await s.asTenant(self, () => roles.deleteRole(own.roleId));
        const holderAfter = await s.asTenant(self, () =>
          s.capp.prisma.appUser.findUnique({ where: { userId: holder.userId }, select: { roleId: true } }),
        );
        const otherAfter = await s.asTenant(other, () => s.capp.prisma.appUser.count({ where: { roleId: other.role.roleId } }));
        s.check(2);
        expect(holderAfter?.roleId).toBeNull();
        expect(otherAfter).toBe(otherBefore);
      });
    });
  });

  c.scenario('lecture', 'catalogue des menus : identique pour tous, sans donnée de tenant', async (s) => {
    const roles = s.get(RolesService);
    await s.bothWays(async ({ self, other }) => {
      s.noLeak(roles.listMenus(), other, 'catalogue des menus');
      s.check();
      expect(roles.listMenus()).toEqual(await s.asTenant(other, () => roles.listMenus()));
      void self;
    });
  });

  // ── HTTP ──────────────────────────────────────────────────────────────────────────────────
  c.scenario('liste', 'HTTP : liste des rôles, droits de menu, jeton de l’autre tenant', async (s) => {
    await s.bothWays(async ({ self, other }) => {
      const res = await s.http.get('/roles', s.token(self, 'admin'));
      s.check(2);
      expect(res.status).toBe(200);
      s.noLeak(responseBody(res), other, 'GET /roles');
      expect((res.body as Array<{ roleId: number }>).map((r) => r.roleId)).toContain(self.role.roleId);
      for (const key of ['reader', 'member'] as const) {
        const denied = await s.http.get('/roles', s.token(self, key));
        s.check();
        expect(denied.status).toBe(403);
      }
    });
  }, 'http');

  c.scenario('ecriture', 'HTTP : mise à jour et suppression d’un rôle de l’autre tenant', async (s) => {
    await s.bothWays(async ({ self, other }) => {
      const token = s.token(self, 'admin');
      await expectIndistinguishableHttp(
        (id) => s.http.patch(`/roles/${id}`, token).send({ name: 'Autre nom', menuKeys: ['/admin/roles'] }),
        other.role.roleId,
      );
      await expectIndistinguishableHttp((id) => s.http.delete(`/roles/${id}`, token), other.role.roleId);
      const still = await s.asTenant(other, () => s.get(RolesService).getRole(other.role.roleId));
      s.check();
      expect(still.name).toBe(other.role.name);
    });
  }, 'http');

  c.scenario('lecture', 'toutes les routes du module avec l’identifiant d’un rôle de l’autre tenant', async (s) => {
    await s.bothWays(async ({ self, other }) => {
      const played = await probeForeignRoutes(s, [RolesController], {
        token: s.token(self, 'admin'),
        foreignId: other.role.roleId,
        other,
      });
      s.check();
      expect(played).toBeGreaterThanOrEqual(3);
    });
  }, 'http');
});
