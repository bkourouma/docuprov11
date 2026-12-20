import { EffectDispatcher } from './effect-dispatcher';
import type { ApplierContext } from '../catalog.contracts';
import { itT } from '../test-support/tenant-it';

// Chantier i18n API : lecture GROUPÉE des langues des destinataires, hors transaction, jamais bloquante.

async function contextFor(prisma: unknown): Promise<ApplierContext> {
  let captured: ApplierContext | undefined;
  const registry = {
    has: () => true,
    get: () => ({
      parse: (a: unknown) => a,
      apply: async (ctx: ApplierContext) => {
        captured = ctx;
        return { effects: [] };
      },
    }),
  };
  const identity = { resolve: async () => ({ user: { userId: 11, username: 'l', isAdmin: false, userGroupId: 10 } }) };
  const rightsFactory = { create: () => ({}) };
  const tx = {
    appUserGroup: { findUnique: async () => ({ userId: 21, user: { username: 'v', fullName: null, isAdmin: false, isDisabled: false } }) },
  };
  const dispatcher = new EffectDispatcher(registry as never, identity as never, rightsFactory as never, prisma as never);
  await dispatcher.apply({
    tx: tx as never,
    now: new Date('2026-11-21T10:00:00Z'),
    instanceId: '1',
    taskId: '9',
    stepKey: 'ia',
    definitionVersionId: 50,
    subject: { type: 'mail', id: '5' },
    input: {},
    stepConfig: {},
    validator: { userGroupId: 20, userId: 21, groupIds: [], roleId: null },
    launcherUserGroupId: 10,
    outcome: 'accepted',
    actions: [{ tool: 'x', arguments: {}, sideEffect: 1, requiresValidation: true, preview: '' }],
  } as never);
  return captured!;
}

describe('EffectDispatcher : langues des destinataires', () => {
  itT('une lecture groupée par le client hors transaction, locale inconnue ignorée', async () => {
    const findMany = jest.fn(async () => [
      { userGroupId: 30, user: { locale: 'en' } },
      { userGroupId: 31, user: { locale: 'ar' } },
      { userGroupId: 32, user: { locale: 'zz' } },
    ]);
    const ctx = await contextFor({ appUserGroup: { findMany } });
    const map = await ctx.recipientLocales!([30, 31, 32]);
    expect(findMany).toHaveBeenCalledTimes(1);
    expect(map.get(30)).toBe('en');
    expect(map.get(31)).toBe('ar');
    expect(map.get(32)).toBe('fr');
  });

  itT('lecture en échec ou client absent : résultat vide, jamais d’erreur', async () => {
    const failing = await contextFor({ appUserGroup: { findMany: jest.fn(async () => { throw new Error('db'); }) } });
    expect((await failing.recipientLocales!([30])).size).toBe(0);
    const none = await contextFor(undefined);
    expect((await none.recipientLocales!([30])).size).toBe(0);
  });
});
