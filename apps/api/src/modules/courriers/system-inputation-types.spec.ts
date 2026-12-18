import { NotFoundException } from '@nestjs/common';
import { MailInputationTypeId } from '@archivage/types';
import { currentTenantId, runAsTenant } from '@archivage/db';
import {
  MailInputationSystemTypes,
  SYSTEM_INPUTATION_TYPES,
  ensureSystemInputationTypes,
} from './system-inputation-types';
import { MailsService } from './mails.service';
import { MailInputationsService } from './mail-inputations.service';
import { DashboardService } from './dashboard.service';
import { MailReferentialsService } from './mail-referentials.service';
import type { AuthUser } from '../auth/auth.types';

// `@archivage/mailer` n'est pas compilé ici : le service de notifications est remplacé par un double.
jest.mock('../notifications/notifications.service', () => ({ NotificationsService: class {} }));

const user: AuthUser = { userId: 1, username: 'op', isAdmin: false, userGroupId: 9 };
const A = 1;
const B = 2;

type Row = { tenantId: number; mailInputationTypeId: number; systemCode: number | null; label: string };

/** Table `mail_inputation_type` simulée : lectures/écritures bornées au tenant courant. */
function fakeTypeTable(initial: Row[]) {
  const rows = [...initial];
  let next = 1000;
  const findFirst = jest.fn(async (args: { where: { systemCode?: number } }) => {
    const t = currentTenantId();
    return (
      rows.find((r) => r.tenantId === t && r.systemCode === (args.where.systemCode ?? null)) ?? null
    );
  });
  const create = jest.fn(
    async (args: { data: { systemCode: number; label: string; suivi: boolean } }) => {
      const row: Row = {
        tenantId: currentTenantId(),
        mailInputationTypeId: next++,
        systemCode: args.data.systemCode,
        label: args.data.label,
      };
      rows.push(row);
      return row;
    },
  );
  return { rows, prisma: { mailInputationType: { findFirst, create } }, findFirst, create };
}

const seedTenant = (tenantId: number, base: number): Row[] =>
  [5, 10, 14, 17].map((code) => ({
    tenantId,
    mailInputationTypeId: base + code,
    systemCode: code,
    label: `type ${code}`,
  }));

describe('types d\u2019imputation système : résolution par code', () => {
  it('chaque tenant obtient ses propres identifiants', async () => {
    const t = fakeTypeTable([...seedTenant(A, 0), ...seedTenant(B, 100)]);
    const svc = new MailInputationSystemTypes(t.prisma as never);

    expect(await runAsTenant(A, () => svc.idsOf())).toEqual({ 5: 5, 10: 10, 14: 14, 17: 17 });
    expect(await runAsTenant(B, () => svc.idsOf())).toEqual({
      5: 105,
      10: 110,
      14: 114,
      17: 117,
    });
    expect(await runAsTenant(B, () => svc.idOf(17))).toBe(117);
  });

  it('tenant non amorcé : identifiants null', async () => {
    const t = fakeTypeTable(seedTenant(A, 0));
    const svc = new MailInputationSystemTypes(t.prisma as never);
    expect(await runAsTenant(B, () => svc.idOf(17))).toBeNull();
  });

  it('met en cache par tenant puis relit après invalidation', async () => {
    const t = fakeTypeTable(seedTenant(A, 0));
    const svc = new MailInputationSystemTypes(t.prisma as never);
    await runAsTenant(A, () => svc.idsOf());
    const apres1 = t.findFirst.mock.calls.length;
    await runAsTenant(A, () => svc.idsOf());
    expect(t.findFirst.mock.calls.length).toBe(apres1);
    svc.invalidate(A);
    await runAsTenant(A, () => svc.idsOf());
    expect(t.findFirst.mock.calls.length).toBe(apres1 * 2);
  });

  it('sans contexte tenant, la résolution est refusée', async () => {
    const svc = new MailInputationSystemTypes(fakeTypeTable([]).prisma as never);
    await expect(svc.idOf(5)).rejects.toThrow();
  });

  it('ensureSystemInputationTypes crée les types manquants, est idempotente et invalide le cache', async () => {
    const t = fakeTypeTable([]);
    const svc = new MailInputationSystemTypes(t.prisma as never);
    expect(await runAsTenant(B, () => svc.idOf(17))).toBeNull();

    const ids = await runAsTenant(B, () => ensureSystemInputationTypes(t.prisma as never));
    expect(Object.keys(ids).map(Number).sort((x, y) => x - y)).toEqual(
      SYSTEM_INPUTATION_TYPES.map((d) => d.code),
    );
    expect(t.rows.filter((r) => r.tenantId === B)).toHaveLength(4);
    const suivi = t.create.mock.calls.find((c) => c[0].data.systemCode === 10)?.[0].data.suivi;
    expect(suivi).toBe(true);

    // Cache de l'instance invalidé par l'amorçage.
    expect(await runAsTenant(B, () => svc.idOf(17))).toBe(ids[17]);

    const encore = await runAsTenant(B, () => ensureSystemInputationTypes(t.prisma as never));
    expect(encore).toEqual(ids);
    expect(t.rows).toHaveLength(4);
  });
});

describe('types d\u2019imputation système : usage par les services', () => {
  const notifications = {
    create: jest.fn().mockResolvedValue({}),
    createMany: jest.fn().mockResolvedValue({ count: 0 }),
  };

  describe('MailsService', () => {
    const build = (types: Row[]) => {
      const t = fakeTypeTable(types);
      const createMany = jest.fn().mockResolvedValue({ count: 1 });
      const tx = { mailInputation: { createMany }, mail: { update: jest.fn().mockResolvedValue({ mailId: 3, title: 'c', destinataireExpediteur: 9, destinataireRoleId: null }) } };
      const prisma = {
        mailInputationType: t.prisma.mailInputationType,
        mail: {
          findFirst: jest
            .fn()
            .mockResolvedValue({ title: 'c', destinataireExpediteur: 9, destinataireRoleId: null }),
          count: jest.fn().mockResolvedValue(0),
          findMany: jest.fn().mockResolvedValue([]),
        },
        mailActionLog: { create: jest.fn().mockResolvedValue({}) },
        appUserGroup: { findUnique: jest.fn().mockResolvedValue(null) },
        $transaction: jest.fn(async (fn: (x: typeof tx) => unknown) => fn(tx)),
      };
      const svc = new MailsService(
        prisma as never,
        notifications as never,
        {} as never,
        undefined,
        new MailInputationSystemTypes(prisma as never),
      );
      return { svc, prisma, createMany };
    };

    it('le parapheur exclut En Copie avec l\u2019identifiant propre à chaque tenant', async () => {
      const { svc, prisma } = build([...seedTenant(A, 0), ...seedTenant(B, 100)]);
      await runAsTenant(A, () => svc.listParapheur(user));
      await runAsTenant(B, () => svc.listParapheur(user));
      const typeFilters = prisma.mail.count.mock.calls.map(
        (c) => c[0].where.inputations.some.mailInputationTypeId,
      );
      expect(typeFilters).toEqual([{ not: 17 }, { not: 117 }]);
    });

    it('tenant non amorcé : le filtre « hors En Copie » est ignoré', async () => {
      const { svc, prisma } = build([]);
      await runAsTenant(A, () => svc.listParapheur(user));
      const some = prisma.mail.count.mock.calls[0][0].where.inputations.some;
      expect(some).toEqual({ userId: 9, dateTreated: null });
    });

    it('la validation DG impute « Pour Suivi » avec l\u2019identifiant du tenant courant', async () => {
      const { svc, createMany } = build([...seedTenant(A, 0), ...seedTenant(B, 100)]);
      await runAsTenant(B, () => svc.validationDG(3, user));
      expect(createMany.mock.calls[0][0].data[0].mailInputationTypeId).toBe(110);
    });

    it('la validation DG sans type « Pour Suivi » : type d\u2019imputation introuvable', async () => {
      const { svc, createMany } = build(seedTenant(A, 0));
      await expect(runAsTenant(B, () => svc.validationDG(3, user))).rejects.toThrow(
        new NotFoundException("Type d'imputation introuvable"),
      );
      expect(createMany).not.toHaveBeenCalled();
    });
  });

  describe('MailInputationsService.createValidation', () => {
    const build = (types: Row[]) => {
      const t = fakeTypeTable(types);
      const seen: number[] = [];
      const prisma = {
        mailInputationType: {
          findFirst: jest.fn(async (args: { where: { systemCode?: number; mailInputationTypeId?: number } }) => {
            if (args.where.mailInputationTypeId != null) {
              const row = t.rows.find(
                (r) =>
                  r.tenantId === currentTenantId() &&
                  r.mailInputationTypeId === args.where.mailInputationTypeId,
              );
              return row ? { label: row.label } : null;
            }
            return t.findFirst(args as never);
          }),
        },
        mail: { findFirst: jest.fn().mockResolvedValue({ title: 'c' }) },
        appUserGroup: {
          findFirst: jest.fn().mockResolvedValue({ userGroupId: 7 }),
          findUnique: jest.fn().mockResolvedValue(null),
        },
      };
      const mails = { autoValiderOnImputation: jest.fn() };
      const svc = new MailInputationsService(
        prisma as never,
        notifications as never,
        mails as never,
        new MailInputationSystemTypes(prisma as never),
      );
      const create = jest
        .spyOn(svc as unknown as { createRow: () => unknown }, 'createRow')
        .mockImplementation(async (...args: unknown[]) => {
          seen.push((args[0] as { mailInputationTypeId: number }).mailInputationTypeId);
          return {};
        });
      return { svc, seen, create };
    };

    it('DG et Direction utilisent les identifiants du tenant courant', async () => {
      const { svc, seen } = build([...seedTenant(A, 0), ...seedTenant(B, 100)]);
      await runAsTenant(B, () => svc.createValidation(1, 7, true, user, new Date()));
      await runAsTenant(B, () => svc.createValidation(1, 7, false, user, new Date()));
      await runAsTenant(A, () => svc.createValidation(1, 7, true, user, new Date()));
      expect(seen).toEqual([105, 114, 5]);
    });

    it('type absent dans le tenant : type d\u2019imputation introuvable', async () => {
      const { svc, seen } = build(seedTenant(A, 0));
      await expect(
        runAsTenant(B, () => svc.createValidation(1, 7, true, user, new Date())),
      ).rejects.toThrow(new NotFoundException("Type d'imputation introuvable"));
      expect(seen).toEqual([]);
    });
  });

  describe('DashboardService (SQL brut)', () => {
    it('lie les identifiants du tenant courant ; absents : conditions neutres', async () => {
      const t = fakeTypeTable([...seedTenant(A, 0), ...seedTenant(B, 100)]);
      const queries: Array<{ sql: string; values: unknown[] }> = [];
      const prisma = {
        mailInputationType: t.prisma.mailInputationType,
        $queryRaw: jest.fn(async (q: { sql: string; values: unknown[] }) => {
          queries.push(q);
          return [{}];
        }),
      };
      const mails = { mailScope: jest.fn().mockResolvedValue('all') };
      const svc = new DashboardService(
        prisma as never,
        mails as never,
        new MailInputationSystemTypes(prisma as never),
      );
      const files = (tenant: number) =>
        runAsTenant(tenant, () => svc.files(user, {} as never)).catch(() => undefined);

      await files(B);
      const q = queries[0];
      expect(q.values).toEqual(expect.arrayContaining([117, 105]));
      expect(q.values).not.toEqual(expect.arrayContaining([17]));

      queries.length = 0;
      await files(3); // tenant non amorcé
      expect(queries[0].sql).not.toContain('mi.mail_inputation_type_id <>');
      expect(queries[0].sql).not.toContain('mi.mail_inputation_type_id =');
    });
  });

  describe('MailReferentialsService : types système protégés', () => {
    const build = (systemCode: number | null) => {
      const prisma = {
        mailInputationType: {
          findUnique: jest.fn().mockResolvedValue({ mailInputationTypeId: 5, systemCode }),
          findMany: jest.fn().mockResolvedValue([]),
          update: jest.fn().mockResolvedValue({}),
        },
      };
      return { svc: new MailReferentialsService(prisma as never), prisma };
    };

    it('refuse de renommer ou désactiver un type système', async () => {
      const { svc, prisma } = build(17);
      await expect(
        runAsTenant(A, () => svc.updateInputationType(5, { label: 'Autre' })),
      ).rejects.toThrow();
      await expect(runAsTenant(A, () => svc.deactivateInputationType(5))).rejects.toThrow();
      expect(prisma.mailInputationType.update).not.toHaveBeenCalled();
    });

    it('autorise la modification d\u2019un type créé par l\u2019administrateur', async () => {
      const { svc, prisma } = build(null);
      await runAsTenant(A, () => svc.deactivateInputationType(5));
      expect(prisma.mailInputationType.update).toHaveBeenCalled();
    });
  });

  it('les codes de @archivage/types correspondent aux types système', () => {
    expect(Object.values(MailInputationTypeId).sort((x, y) => x - y)).toEqual(
      SYSTEM_INPUTATION_TYPES.map((d) => d.code),
    );
  });
});
