import { getTenantContext, isPlatformContext, runAsTenant } from '@archivage/db';
import { ASSIGNABLE_MENU_KEYS } from '../../roles/menu-catalog';
import {
  applyStarterPack,
  STARTER_ADMIN_GROUP_NAME,
  STARTER_ADMIN_ROLE_NAME,
  type StarterPackDb,
} from './tenant-starter-pack';

interface Call {
  model: string;
  op: string;
  data: unknown;
  tenantId: number | null;
  platform: boolean;
}

/** Faux client : enregistre chaque écriture avec le tenant du contexte courant. */
function recorder() {
  const calls: Call[] = [];
  let seq = 100;
  const idKeys: Record<string, string> = { role: 'roleId', appGroup: 'groupId' };
  const model = (name: string) => ({
    create: (args: { data: unknown }) => {
      calls.push({ model: name, op: 'create', data: args.data, tenantId: getTenantContext()?.tenantId ?? null, platform: isPlatformContext() });
      return Promise.resolve({ [idKeys[name] ?? 'id']: ++seq });
    },
    createMany: (args: { data: unknown }) => {
      calls.push({ model: name, op: 'createMany', data: args.data, tenantId: getTenantContext()?.tenantId ?? null, platform: isPlatformContext() });
      return Promise.resolve({ count: Array.isArray(args.data) ? args.data.length : 0 });
    },
  });
  const names = [
    'role', 'roleMenuPermission', 'appGroup', 'fileType', 'mailInputationType', 'externalEntityType',
    'destructionMode', 'finalFate', 'lendingMotive', 'gedAiSetting', 'emailTemplateSetting', 'wfBudget',
  ];
  const db = Object.fromEntries(names.map((n) => [n, model(n)])) as unknown as StarterPackDb;
  const rows = (name: string): unknown[] =>
    calls.filter((c) => c.model === name).flatMap((c) => (Array.isArray(c.data) ? c.data : [c.data]));
  return { db, calls, rows };
}

describe('applyStarterPack', () => {
  it('ne crée pas les types d\'imputation quand le lot courrier les fournit', async () => {
    const { db, rows } = recorder();
    await runAsTenant(7, () => applyStarterPack(db, 7, { skipInputationTypes: true }));
    expect(rows('mailInputationType')).toEqual([]);
    expect(rows('externalEntityType')).toHaveLength(1);
  });

  it('crée l\'état d\'une installation neuve et rend les identifiants utiles', async () => {
    const { db, rows } = recorder();
    const result = await runAsTenant(7, () => applyStarterPack(db, 7));

    expect(result.adminRoleId).toBeGreaterThan(0);
    expect(result.adminGroupId).toBeGreaterThan(0);

    expect(rows('role')).toEqual([expect.objectContaining({ name: STARTER_ADMIN_ROLE_NAME, isSystem: true })]);
    const menus = rows('roleMenuPermission') as Array<{ roleId: number; menuKey: string }>;
    expect(menus.map((m) => m.menuKey)).toEqual(ASSIGNABLE_MENU_KEYS);
    expect(new Set(menus.map((m) => m.menuKey)).size).toBe(menus.length);
    expect(menus.every((m) => m.roleId === result.adminRoleId)).toBe(true);
    expect(rows('appGroup')).toEqual([{ name: STARTER_ADMIN_GROUP_NAME }]);

    expect((rows('fileType') as Array<{ extension: string }>).map((f) => f.extension)).toEqual(['.pdf', '.jpg', '.png', '.tiff']);
    expect(rows('mailInputationType')).toEqual([
      { label: 'Validation DG', suivi: false },
      { label: 'Pour Suivi', suivi: true },
      { label: 'Validation Direction', suivi: false },
      { label: 'En Copie', suivi: false },
    ]);
    expect(rows('externalEntityType')).toEqual([{ label: 'Non défini' }]);
    expect(rows('destructionMode')).toHaveLength(3);
    expect(rows('finalFate')).toHaveLength(3);
    expect(rows('lendingMotive')).toHaveLength(3);
    expect(rows('gedAiSetting')).toEqual([{ mode: 0, maskingEnabled: true }]);
    expect(rows('emailTemplateSetting')).toHaveLength(1);
    expect(rows('wfBudget')).toEqual([{ periodKind: 0 }]);
  });

  it('ne force aucun identifiant et ne pose aucun tenant à la main', async () => {
    const { db, calls } = recorder();
    await runAsTenant(7, () => applyStarterPack(db, 7));
    for (const call of calls) {
      const items = Array.isArray(call.data) ? call.data : [call.data];
      for (const item of items as Array<Record<string, unknown>>) {
        expect(Object.keys(item).filter((k) => /Id$/.test(k) && k !== 'roleId')).toEqual([]);
        expect(item).not.toHaveProperty('tenantId');
      }
    }
  });

  it('écrit uniquement dans le contexte du tenant créé', async () => {
    const { db, calls } = recorder();
    await runAsTenant(7, () => applyStarterPack(db, 7));
    expect(calls.length).toBeGreaterThan(0);
    expect(calls.every((c) => c.tenantId === 7 && !c.platform)).toBe(true);
  });

  it('est étanche entre deux tenants : chaque appel suit son propre contexte', async () => {
    const { db, calls } = recorder();
    await Promise.all([runAsTenant(7, () => applyStarterPack(db, 7)), runAsTenant(8, () => applyStarterPack(db, 8))]);
    expect(new Set(calls.map((c) => c.tenantId))).toEqual(new Set([7, 8]));
    expect(calls.filter((c) => c.tenantId === 7)).toHaveLength(calls.filter((c) => c.tenantId === 8).length);
  });
});
