import { runAsPlatform, runAsTenant, currentTenantId, TenantContextMissingError } from '@archivage/db';
import { itT, TENANT_1, TENANT_2 } from '../tenant-test';
import type { PrismaService } from '../../prisma/prisma.service';
import { PrincipalService } from '../../workflows/principal.service';
import { WORKFLOWS_MENUS } from '../../workflows/workflows.menus';
import { AgentIdentityError } from '../agent.contracts';
import { AgentIdentityService } from './agent-identity.service';

interface Row {
  userId: number;
  user: {
    username: string;
    fullName: string | null;
    isAdmin: boolean;
    isDisabled: boolean;
    roleId: number | null;
    role: { isActive: boolean; isSystem: boolean; menus: Array<{ menuKey: string }> } | null;
  };
}

function row(over: Partial<Row['user']> = {}, userId = 5): Row {
  return {
    userId,
    user: {
      username: 'lanceur',
      fullName: 'Awa Lanceur',
      isAdmin: false,
      isDisabled: false,
      roleId: 9,
      role: { isActive: true, isSystem: false, menus: [{ menuKey: WORKFLOWS_MENUS.launch }] },
      ...over,
    },
  };
}

function build(found: Row | null) {
  const prisma = {
    appUserGroup: {
      findUnique: jest.fn().mockResolvedValue(found),
      findMany: jest.fn().mockResolvedValue([{ groupId: 1 }, { groupId: 2 }]),
    },
  };
  const principals = new PrincipalService(prisma as unknown as PrismaService);
  return { prisma, svc: new AgentIdentityService(prisma as unknown as PrismaService, principals) };
}

async function codeOf(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (e) {
    expect(e).toBeInstanceOf(AgentIdentityError);
    return (e as AgentIdentityError).code;
  }
  throw new Error('une AgentIdentityError était attendue');
}

describe('AgentIdentityService.resolve', () => {
  itT('reconstruit l’identité complète en base (AuthUser + principal)', async () => {
    const { svc } = build(row());
    await expect(svc.resolve(50)).resolves.toEqual({
      user: { userId: 5, username: 'lanceur', isAdmin: false, userGroupId: 50, fullName: 'Awa Lanceur', tenantId: 1 },
      principal: { userGroupId: 50, userId: 5, groupIds: [1, 2], roleId: 9 },
    });
  });

  itT('acteur inconnu => not_found', async () => {
    const { svc } = build(null);
    expect(await codeOf(svc.resolve(50))).toBe('not_found');
  });

  itT('compte désactivé => disabled', async () => {
    const { svc } = build(row({ isDisabled: true }));
    expect(await codeOf(svc.resolve(50))).toBe('disabled');
  });

  itT('droit de lancer retiré => no_launch_right', async () => {
    const { svc } = build(row({ role: { isActive: true, isSystem: false, menus: [] } }));
    expect(await codeOf(svc.resolve(50))).toBe('no_launch_right');
  });

  itT('rôle désactivé => plus de droit de lancer', async () => {
    const { svc } = build(
      row({ role: { isActive: false, isSystem: false, menus: [{ menuKey: WORKFLOWS_MENUS.launch }] } }),
    );
    expect(await codeOf(svc.resolve(50))).toBe('no_launch_right');
  });

  itT('identifiant invalide => invalid, sans toucher la base', async () => {
    const { svc, prisma } = build(row());
    for (const bad of [0, -1, 1.5, Number.NaN, 2 ** 60]) {
      expect(await codeOf(svc.resolve(bad))).toBe('invalid');
    }
    expect(prisma.appUserGroup.findUnique).not.toHaveBeenCalled();
  });

  itT('isAdmin est relu en base : un non-admin ne devient jamais administrateur', async () => {
    const { svc } = build(row({ isAdmin: false }));
    expect((await svc.resolve(50)).user.isAdmin).toBe(false);
  });

  itT('un administrateur en base l’est dans l’identité (relu, pas déduit d’un paramètre)', async () => {
    const { svc } = build(row({ isAdmin: true, role: null, roleId: null }));
    const id = await svc.resolve(50);
    expect(id.user.isAdmin).toBe(true);
    expect(id.principal.roleId).toBeNull();
  });

  itT('administrateur rétrogradé depuis : l’identité n’est plus administrateur', async () => {
    const first = build(row({ isAdmin: true }));
    expect((await first.svc.resolve(50)).user.isAdmin).toBe(true);
    const later = build(row({ isAdmin: false }));
    expect((await later.svc.resolve(50)).user.isAdmin).toBe(false);
  });

  itT('l’acteur lu pour un autre identifiant ne fuit pas : le userGroupId demandé est celui de l’identité', async () => {
    const { svc } = build(row());
    const id = await svc.resolve(50);
    expect(id.user.userGroupId).toBe(50);
    expect(id.principal.userGroupId).toBe(50);
  });
});

describe('AgentIdentityService.resolve : isolation par tenant', () => {
  // Double qui se comporte comme le client étendu : une ligne n'est visible que dans son tenant.
  function buildTwoTenants() {
    const rowsByTenant = new Map<number, Map<number, Row>>([
      [TENANT_1, new Map([[50, row({}, 5)]])],
      [TENANT_2, new Map([[60, row({ username: 'autre' }, 6)]])],
    ]);
    const prisma = {
      appUserGroup: {
        findUnique: jest.fn(async ({ where }: { where: { userGroupId: number } }) =>
          rowsByTenant.get(currentTenantId())?.get(where.userGroupId) ?? null),
        findMany: jest.fn().mockResolvedValue([{ groupId: 1 }]),
      },
    };
    const principals = new PrincipalService(prisma as unknown as PrismaService);
    return new AgentIdentityService(prisma as unknown as PrismaService, principals);
  }

  it('un lanceur d’un autre tenant est introuvable, comme un lanceur inexistant', async () => {
    const svc = buildTwoTenants();
    const foreign = await runAsTenant(TENANT_1, () => codeOf(svc.resolve(60)));
    const missing = await runAsTenant(TENANT_1, () => codeOf(svc.resolve(999)));
    expect(foreign).toBe('not_found');
    expect(foreign).toBe(missing);
  });

  it('l’identité produite est celle du tenant courant', async () => {
    const svc = buildTwoTenants();
    const t1 = await runAsTenant(TENANT_1, () => svc.resolve(50));
    const t2 = await runAsTenant(TENANT_2, () => svc.resolve(60));
    expect(t1.user.tenantId).toBe(TENANT_1);
    expect(t2.user.tenantId).toBe(TENANT_2);
    expect(t2.user.username).toBe('autre');
  });

  it('hors contexte tenant (y compris plateforme) : échec fermé', async () => {
    const svc = buildTwoTenants();
    await expect(svc.resolve(50)).rejects.toBeInstanceOf(TenantContextMissingError);
    await expect(runAsPlatform(() => svc.resolve(50))).rejects.toBeInstanceOf(TenantContextMissingError);
  });
});
