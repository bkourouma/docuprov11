import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { requireTenantContext, runAsPlatform, runAsTenant, TenantContextMissingError } from '@archivage/db';
import type { WfGraph } from '@archivage/types';
import type { AuthUser } from '../auth/auth.types';
import type { PrismaService } from '../prisma/prisma.service';
import { DefinitionsService } from './definitions.service';
import type { WfPrincipal, WorkflowEngineApi } from './engine/engine.types';
import { WorkflowEventsPublisher } from './extension/workflow-events';
import { InboxService } from './inbox.service';
import { InstancesService } from './instances.service';
import { PrincipalService } from './principal.service';
import { SubjectAccessRegistry } from './extension/subject-access';

// Isolation par tenant des services du module (doubles de base émulant le filtre de l'extension) : le tenant 1
// ne voit ni ne modifie jamais les éléments du tenant 2, et la réponse est celle d'un élément inexistant.

type Row = { tenantId: number } & Record<string, unknown>;

/** Table factice : ne renvoie que les lignes du tenant courant, et refuse tout accès hors contexte tenant. */
function table(rows: Row[], key: string) {
  const visible = () => {
    const { tenantId } = requireTenantContext();
    return rows.filter((r) => r.tenantId === tenantId);
  };
  const matches = (r: Row, where: Record<string, unknown> | undefined) =>
    Object.entries(where ?? {}).every(([k, v]) => (typeof v === 'object' && v !== null ? true : r[k] === v));
  return {
    findUnique: jest.fn(async ({ where }: { where: Record<string, unknown> }) =>
      visible().find((r) => r[key] === where[key]) ?? null,
    ),
    findMany: jest.fn(async ({ where }: { where?: Record<string, unknown> } = {}) =>
      visible().filter((r) => matches(r, where)),
    ),
  };
}

const user1: AuthUser = { userId: 5, username: 'u1', isAdmin: false, userGroupId: 50, tenantId: 1 };

describe('PrincipalService : appartenances du tenant courant seulement', () => {
  const rows: Row[] = [
    { tenantId: 1, userGroupId: 50, userId: 5, groupId: 1, user: { isDisabled: false, roleId: 9, role: { isActive: true } } },
    { tenantId: 2, userGroupId: 60, userId: 6, groupId: 2, user: { isDisabled: false, roleId: 9, role: { isActive: true } } },
  ];
  const prisma = { appUserGroup: table(rows, 'userGroupId'), appUser: { findUnique: jest.fn() } };
  const svc = new PrincipalService(prisma as unknown as PrismaService);

  it('acteur du tenant : principal construit', async () => {
    await expect(runAsTenant(1, () => svc.buildPrincipal(user1))).resolves.toMatchObject({ userGroupId: 50, groupIds: [1] });
  });

  it('acteur d’un autre tenant : même refus qu’un acteur inexistant', async () => {
    const other = { ...user1, userId: 6, userGroupId: 60 };
    const missing = { ...user1, userId: 99, userGroupId: 999 };
    const a = await runAsTenant(1, () => svc.buildPrincipal(other)).catch((e: unknown) => e);
    const b = await runAsTenant(1, () => svc.buildPrincipal(missing)).catch((e: unknown) => e);
    expect(a).toBeInstanceOf(ForbiddenException);
    expect(b).toBeInstanceOf(ForbiddenException);
    expect((a as Error).message).toBe((b as Error).message);
  });

  it('annuaire : un utilisateur d’un autre tenant n’est ni actif ni lanceur', async () => {
    await expect(runAsTenant(1, () => svc.isUserGroupActive(60))).resolves.toBe(false);
    await expect(runAsTenant(1, () => svc.describeUserGroup(60))).resolves.toBeNull();
    await expect(runAsTenant(1, () => svc.isUserGroupActive(50))).resolves.toBe(true);
  });

  it('hors contexte tenant : refus', async () => {
    await expect(svc.isUserGroupActive(50)).rejects.toBeInstanceOf(TenantContextMissingError);
    await expect(runAsPlatform(() => svc.isUserGroupActive(50))).rejects.toBeInstanceOf(TenantContextMissingError);
  });
});

describe('PrincipalService.describeActors : noms du tenant courant seulement', () => {
  /** Table factice filtrée par tenant, qui applique le filtre `in` sur la clé. */
  const byIds = (rows: Row[], key: string) => ({
    findMany: jest.fn(async ({ where }: { where: Record<string, { in: number[] }> }) => {
      const { tenantId } = requireTenantContext();
      return rows.filter((r) => r.tenantId === tenantId && where[key]!.in.includes(r[key] as number));
    }),
  });
  const prisma = {
    appUserGroup: byIds(
      [
        { tenantId: 1, userGroupId: 50, user: { fullName: 'Awa Diallo', username: 'awa' } },
        { tenantId: 1, userGroupId: 51, user: { fullName: '  ', username: 'sans.nom' } },
        { tenantId: 2, userGroupId: 60, user: { fullName: 'Autre Client', username: 'autre' } },
      ],
      'userGroupId',
    ),
    appGroup: byIds([{ tenantId: 2, groupId: 2, name: 'Profil autre' }], 'groupId'),
    role: byIds([{ tenantId: 1, roleId: 9, name: 'Archiviste' }], 'roleId'),
  };
  const svc = new PrincipalService(prisma as unknown as PrismaService);

  it('un identifiant d’un autre tenant ou inexistant ne donne aucun nom', async () => {
    await expect(
      runAsTenant(1, () => svc.describeActors({ userGroupIds: [50, 51, 60, 999], groupIds: [2], roleIds: [9] })),
    ).resolves.toEqual({ users: { 50: 'Awa Diallo', 51: 'sans.nom' }, groups: {}, roles: { 9: 'Archiviste' } });
  });
});

describe('InboxService : éléments de boîte du tenant courant seulement', () => {
  const principal: WfPrincipal = { userGroupId: 50, userId: 5, groupIds: [1], roleId: 9 };
  const rows: Row[] = [
    { tenantId: 1, wfInboxItemId: 12n, taskId: 700n, assigneeUserGroupId: 50 },
    { tenantId: 2, wfInboxItemId: 13n, taskId: 800n, assigneeUserGroupId: 50 },
  ];
  function build() {
    const engine = { claimTask: jest.fn().mockResolvedValue({ events: [] }) };
    const prisma = { wfInboxItem: table(rows, 'wfInboxItemId') };
    const principals = { buildPrincipal: jest.fn().mockResolvedValue(principal) };
    const svc = new InboxService(
      engine as unknown as WorkflowEngineApi,
      prisma as unknown as PrismaService,
      principals as unknown as PrincipalService,
      new WorkflowEventsPublisher(),
    );
    return { engine, svc };
  }

  it('élément du tenant : action transmise au moteur', async () => {
    const t = build();
    await runAsTenant(1, () => t.svc.claim(user1, '12'));
    expect(t.engine.claimTask).toHaveBeenCalledWith({ taskId: '700', principal });
  });

  it('élément d’un autre tenant : 404 identique à un élément inexistant, moteur jamais appelé', async () => {
    const t = build();
    const other = await runAsTenant(1, () => t.svc.claim(user1, '13')).catch((e: unknown) => e);
    const missing = await runAsTenant(1, () => t.svc.claim(user1, '9999')).catch((e: unknown) => e);
    expect(other).toBeInstanceOf(NotFoundException);
    expect(missing).toBeInstanceOf(NotFoundException);
    expect((other as Error).message).toBe((missing as Error).message);
    expect(t.engine.claimTask).not.toHaveBeenCalled();
  });
});

describe('InstancesService : instances du tenant courant seulement', () => {
  const detail = (tenantId: number) => ({
    instance: { startedBy: 50, tenantId },
    tasks: [],
    events: [],
    inboxItems: [],
  });
  function build() {
    const instances: Record<string, number> = { '1': 1, '2': 2 };
    const engine = {
      getInstanceDetail: jest.fn(async (id: string) => {
        const { tenantId } = requireTenantContext();
        return instances[id] === tenantId ? detail(tenantId) : null;
      }),
      startInstance: jest.fn().mockResolvedValue({ created: true, instance: {}, events: [] }),
    };
    const principals = {
      buildPrincipal: jest.fn().mockResolvedValue({ userGroupId: 50, userId: 5, groupIds: [], roleId: null }),
      hasAdminMenu: jest.fn().mockResolvedValue(true),
      describeActors: jest.fn().mockResolvedValue({ users: {}, groups: {}, roles: {} }),
    };
    const svc = new InstancesService(
      engine as unknown as WorkflowEngineApi,
      principals as unknown as PrincipalService,
      new WorkflowEventsPublisher(),
      new SubjectAccessRegistry(),
    );
    return { engine, svc };
  }

  it('instance du tenant : détail rendu ; instance d’un autre tenant : 404 identique à inexistante', async () => {
    const t = build();
    await expect(runAsTenant(1, () => t.svc.detail(user1, '1'))).resolves.toBeDefined();
    const other = await runAsTenant(1, () => t.svc.detail(user1, '2')).catch((e: unknown) => e);
    const missing = await runAsTenant(1, () => t.svc.detail(user1, '777')).catch((e: unknown) => e);
    expect(other).toBeInstanceOf(NotFoundException);
    expect((other as Error).message).toBe((missing as Error).message);
  });

  it('annulation d’une instance d’un autre tenant : 404, le moteur n’agit pas', async () => {
    const t = build();
    await expect(runAsTenant(1, () => t.svc.cancel(user1, '2'))).rejects.toBeInstanceOf(NotFoundException);
  });

  it('objet lié sans contrôleur d’accès : lancement refusé avant le moteur', async () => {
    const t = build();
    await expect(
      runAsTenant(1, () => t.svc.launch(user1, { definitionId: 1, subjectType: 'mail', subjectId: '5' } as never)),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(t.engine.startInstance).not.toHaveBeenCalled();
  });
});

describe('DefinitionsService : cloisonnement', () => {
  const rows: Row[] = [
    {
      tenantId: 1,
      wfDefinitionId: 5,
      name: 'A',
      description: null,
      status: 0,
      source: 0,
      isLowRisk: false,
      lowRiskMarkedBy: null,
      lowRiskMarkedAt: null,
      createdBy: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      tenantId: 2,
      wfDefinitionId: 6,
      name: 'B',
      description: null,
      status: 0,
      source: 0,
      isLowRisk: false,
      lowRiskMarkedBy: null,
      lowRiskMarkedAt: null,
      createdBy: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ];
  const prismaFake = () => ({
    wfDefinition: table(rows, 'wfDefinitionId'),
    wfDefinitionVersion: { findMany: jest.fn(async () => []) },
  });

  it('définition d’un autre tenant : 404 identique à une définition inexistante', async () => {
    const svc = new DefinitionsService(prismaFake() as unknown as PrismaService);
    expect((await runAsTenant(1, () => svc.get(5, user1))).definition.name).toBe('A');
    const other = await runAsTenant(1, () => svc.get(6, user1)).catch((e: unknown) => e);
    const missing = await runAsTenant(1, () => svc.get(404, user1)).catch((e: unknown) => e);
    expect(other).toBeInstanceOf(NotFoundException);
    expect((other as Error).message).toBe((missing as Error).message);
  });

  it('verrou de la définition : SQL brut filtré par le tenant courant, refusé hors contexte', async () => {
    const svc = new DefinitionsService(prismaFake() as unknown as PrismaService) as unknown as {
      lockDefinition: (tx: unknown, id: number) => Promise<void>;
    };
    const calls: Array<{ sql: string; values: unknown[] }> = [];
    const tx = {
      $queryRaw: jest.fn(async (strings: TemplateStringsArray, ...values: unknown[]) => {
        let sql = '';
        const bound: unknown[] = [];
        strings.forEach((chunk, i) => {
          sql += chunk;
          if (i >= values.length) return;
          const v = values[i] as { sql?: string; values?: unknown[] };
          if (v && typeof v === 'object' && 'sql' in v && 'values' in v) {
            sql += v.sql;
            bound.push(...(v.values as unknown[]));
          } else {
            sql += '?';
            bound.push(v);
          }
        });
        calls.push({ sql, values: bound });
        return [];
      }),
    };
    await runAsTenant(4, () => svc.lockDefinition(tx, 5));
    expect(calls[0].sql).toContain('"tenant_id" = ?');
    expect(calls[0].values).toEqual([4, 5]);
    await expect(Promise.resolve().then(() => svc.lockDefinition(tx, 5))).rejects.toBeInstanceOf(TenantContextMissingError);
    expect(calls).toHaveLength(1);
  });

  it('publication : un bénéficiaire (utilisateur, groupe, rôle) absent du tenant est signalé', async () => {
    const graph = {
      schemaVersion: 1,
      start: 'a',
      steps: [
        { key: 'a', name: 'A', type: 'validation', assignee: { kind: 'user', id: 60 }, next: [{ to: 'b' }] },
        { key: 'b', name: 'B', type: 'validation', assignee: { kind: 'group', id: 2 }, next: [{ to: 'c' }] },
        { key: 'c', name: 'C', type: 'validation', assignee: { kind: 'role', id: 3 }, next: [{ to: 'd' }] },
        { key: 'd', name: 'D', type: 'validation', assignee: { kind: 'initiator' }, next: [] },
      ],
    } as unknown as WfGraph;
    const known = { userGroup: [50], group: [1], role: [3] };
    const tx = {
      appUserGroup: { findUnique: jest.fn(async ({ where }: { where: { userGroupId: number } }) => (known.userGroup.includes(where.userGroupId) ? where : null)) },
      appGroup: { findUnique: jest.fn(async ({ where }: { where: { groupId: number } }) => (known.group.includes(where.groupId) ? where : null)) },
      role: { findUnique: jest.fn(async ({ where }: { where: { roleId: number } }) => (known.role.includes(where.roleId) ? where : null)) },
    };
    const svc = new DefinitionsService({} as PrismaService) as unknown as {
      collectAssigneeIssues: (tx: unknown, g: WfGraph) => Promise<Array<{ code: string; stepKey: string }>>;
    };
    const issues = await svc.collectAssigneeIssues(tx, graph);
    expect(issues.map((i) => [i.code, i.stepKey])).toEqual([
      ['ASSIGNEE_NOT_FOUND', 'a'],
      ['ASSIGNEE_NOT_FOUND', 'b'],
    ]);
  });
});
