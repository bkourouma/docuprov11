import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { runAsTenant, TenantContextMissingError } from '@archivage/db';
import { AuditService } from '../../audit/audit.service';
import type { AuthUser } from '../../auth/auth.types';
import { AgentAdminService, toBudgetDto } from './agent-admin.service';
import { updateWfBudgetSchema } from './agent-admin.dto';
import { createBudgetFake, type BudgetFake } from './wf-budget.fake';

// Faux Prisma (`wf-budget.fake.ts`) : opérations cloisonnées par le VRAI crochet de l'extension (tenants 1
// et 2) ; journal d'audit écrit par le VRAI AuditService sur ce même faux client.

const NOW = new Date('2026-11-21T10:00:00.000Z');
const T1 = 1;
const T2 = 2;
const admin: AuthUser = { userId: 1, username: 'admin', isAdmin: true, userGroupId: 10, fullName: 'Admin Test' };
const admin2: AuthUser = { userId: 2, username: 'admin2', isAdmin: true, userGroupId: 20, fullName: 'Admin Deux' };
const machine: AuthUser = { userId: 0, username: 'scan', isAdmin: false, userGroupId: null, isScanAgent: true };
const noGroup: AuthUser = { userId: 9, username: 'x', isAdmin: false, userGroupId: null };

type Over = Record<string, unknown>;

/**
 * Tenant 1 : ligne globale (`global`, null = absente) et workflows 5 et 6 ; tenant 2 : workflow 50.
 * `extra` : lignes `wf_budget` supplémentaires du tenant 1.
 */
function build(global: Over | null = {}, extra: [number, Over][] = [], mode = 1) {
  const f = createBudgetFake();
  if (global) f.addBudget(T1, null, { periodStart: new Date('2026-11-01T00:00:00.000Z'), updatedAt: NOW, ...global });
  for (const [def, over] of extra) f.addBudget(T1, def, { periodStart: new Date('2026-11-01T00:00:00.000Z'), ...over });
  f.addDefinition(T1, 5);
  f.addDefinition(T1, 6);
  f.addDefinition(T2, 50);
  // Groupes des acteurs (clé étrangère de l'audit) : un par tenant concerné.
  f.db.rows('AppUserGroup').push({ userGroupId: 10, tenantId: T1 }, { userGroupId: 20, tenantId: T2 });
  const ai = { getEffectiveConfig: jest.fn(() => Promise.resolve({ mode })) };
  const audit = new AuditService(f.prisma as never);
  const dataChange = jest.spyOn(audit, 'dataChange');
  const service = new AgentAdminService(f.prisma as never, ai as never, audit);
  return { f, service, dataChange, ai };
}

const as = <R>(fn: () => R, tenantId = T1): R => runAsTenant(tenantId, fn);
const audits = (f: BudgetFake) => f.db.rows('DataChangeAudit');
const lastAudit = (f: BudgetFake) => audits(f)[audits(f).length - 1] as Record<string, string | number | undefined>;
const updates = (f: BudgetFake) => f.modelCalls.filter((c) => c === 'wfBudget.update' || c === 'wfBudget.updateMany');

describe('AgentAdminService : acteur', () => {
  it('refuse l’identité machine et un compte sans groupe, partout', async () => {
    const { service } = build();
    for (const who of [machine, noGroup]) {
      await expect(as(() => service.status(who))).rejects.toBeInstanceOf(ForbiddenException);
      await expect(as(() => service.getBudget(who))).rejects.toBeInstanceOf(ForbiddenException);
      await expect(as(() => service.updateBudget({ capAmount: 1 }, who))).rejects.toBeInstanceOf(ForbiddenException);
      await expect(as(() => service.setEmergencyStop({ active: true }, who))).rejects.toBeInstanceOf(ForbiddenException);
    }
  });
});

describe('AgentAdminService.status / getBudget', () => {
  it('status : aucun secret, seulement mode IA et arrêt global', async () => {
    const { service } = build({ emergencyStop: true, emergencyStopAt: NOW }, [], 2);
    expect(await as(() => service.status(admin))).toEqual({ aiEnabled: true, aiMode: 2, emergencyStopGlobal: true });
  });

  it('status : IA désactivée (mode 0)', async () => {
    const { service } = build({}, [], 0);
    expect(await as(() => service.status(admin))).toEqual({ aiEnabled: false, aiMode: 0, emergencyStopGlobal: false });
  });

  it('getBudget : global + workflows, montants en chaîne', async () => {
    const { service } = build({ capAmount: '1000', consumedAmount: 12.5, consumedTokens: 4200 }, [[5, { capAmount: '50' }]]);
    const res = await as(() => service.getBudget(admin));
    expect(res.global).toMatchObject({ definitionId: null, capAmount: '1000', consumedAmount: '12.5', consumedTokens: '4200' });
    expect(res.workflows).toHaveLength(1);
    expect(res.workflows[0]).toMatchObject({ definitionId: 5, capAmount: '50', periodStart: '2026-11-01' });
    expect(typeof res.global.consumedTokens).toBe('string');
  });

  it('crée la ligne globale du tenant si elle manque (défauts : aucun plafond, pas d’arrêt)', async () => {
    const { service, f } = build(null);
    const res = await as(() => service.getBudget(admin));
    expect(res.global).toMatchObject({ definitionId: null, capAmount: null, emergencyStop: false });
    expect(f.budgets()).toHaveLength(1);
    expect(f.row(T1, null)?.tenantId).toBe(T1);
    const insert = f.captured.find((c) => c.sql.includes('INSERT INTO "wf_budget"'));
    expect(insert?.values[0]).toBe(T1);
  });

  it('hors contexte tenant : refus (aucune lecture ni création)', async () => {
    const { service, f } = build(null);
    await expect(service.getBudget(admin)).rejects.toBeInstanceOf(TenantContextMissingError);
    expect(f.budgets()).toHaveLength(0);
  });
});

describe('AgentAdminService.updateBudget', () => {
  it('modifie la ligne globale (plafond, période, seuil, devise) et journalise ancien/nouveau', async () => {
    const { service, f } = build();
    const dto = await as(() =>
      service.updateBudget({ capAmount: 2500.5, periodKind: 1, alertThreshold: 0.9, currency: 'EUR' }, admin),
    );
    expect(dto).toMatchObject({ capAmount: '2500.5000', periodKind: 1, alertThreshold: '0.900', currency: 'EUR', updatedBy: 10 });
    expect(audits(f)).toHaveLength(1);
    const entry = lastAudit(f);
    expect(entry).toMatchObject({ tenantId: T1, userGroupId: 10, actorFullName: 'Admin Test', objectRef: 'wf_budget:global' });
    expect(JSON.parse(String(entry.oldValue))).toMatchObject({ capAmount: null, currency: 'XOF', periodKind: 0 });
    expect(JSON.parse(String(entry.newValue))).toMatchObject({ capAmount: '2500.5000', currency: 'EUR', periodKind: 1 });
  });

  it('capAmount null retire le plafond ; un champ absent n’est pas modifié', async () => {
    const { service } = build({ capAmount: '10', currency: 'XOF', periodKind: 2 });
    const dto = await as(() => service.updateBudget({ capAmount: null }, admin));
    expect(dto).toMatchObject({ capAmount: null, currency: 'XOF', periodKind: 2 });
  });

  it('crée à la demande la ligne du workflow (la définition existe dans le tenant) et journalise sans ancienne valeur', async () => {
    const { service, f } = build();
    const dto = await as(() => service.updateBudget({ definitionId: 5, capAmount: 40 }, admin));
    expect(dto).toMatchObject({ definitionId: 5, capAmount: '40.0000' });
    expect(f.budgets().filter((r) => r.definitionId === 5)).toHaveLength(1);
    expect(f.row(T1, 5)?.tenantId).toBe(T1);
    const entry = lastAudit(f);
    expect(entry.objectRef).toBe('wf_budget:definition:5');
    expect(entry.oldValue).toBeUndefined();
  });

  it('définition inconnue => 404, rien n’est créé ni journalisé', async () => {
    const { service, f } = build();
    await expect(as(() => service.updateBudget({ definitionId: 999, capAmount: 1 }, admin))).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(f.budgets()).toHaveLength(1);
    expect(audits(f)).toHaveLength(0);
  });

  it('changement de devise refusé (409) s’il y a du consommé ; la période, elle, ne remet rien à zéro', async () => {
    const { service, f } = build({ consumedAmount: 3.2, currency: 'XOF' });
    await expect(as(() => service.updateBudget({ currency: 'EUR' }, admin))).rejects.toBeInstanceOf(ConflictException);
    expect(f.row(T1, null)?.currency).toBe('XOF');
    expect(audits(f)).toHaveLength(0);
    const dto = await as(() => service.updateBudget({ periodKind: 2 }, admin));
    expect(dto).toMatchObject({ periodKind: 2, consumedAmount: '3.2' });
  });

  it('changement de devise accepté sans consommé ; la même devise est toujours acceptée', async () => {
    const { service } = build({ consumedAmount: 5 });
    await expect(as(() => service.updateBudget({ currency: 'XOF', capAmount: 9 }, admin))).resolves.toMatchObject({
      capAmount: '9.0000',
    });
    const fresh = build();
    await expect(as(() => fresh.service.updateBudget({ currency: 'USD' }, admin))).resolves.toMatchObject({ currency: 'USD' });
  });

  it('une panne du journal d’audit ne défait pas la modification', async () => {
    const { service, dataChange } = build();
    dataChange.mockRejectedValueOnce(new Error('audit indisponible'));
    const logSpy = jest.spyOn(service['logger'], 'error').mockImplementation(() => undefined);
    await expect(as(() => service.updateBudget({ capAmount: 1 }, admin))).resolves.toMatchObject({ capAmount: '1.0000' });
    expect(logSpy).toHaveBeenCalledTimes(1);
    expect(String(logSpy.mock.calls[0]?.[0])).not.toContain('audit indisponible');
  });
});

describe('updateWfBudgetSchema', () => {
  it('accepte un corps valide et refuse les valeurs hors bornes / clés inconnues', () => {
    const ok = updateWfBudgetSchema.safeParse({ definitionId: 3, capAmount: 0, periodKind: 2, alertThreshold: 1, currency: 'XOF' });
    expect(ok.success).toBe(true);
    expect(updateWfBudgetSchema.safeParse({ definitionId: null, capAmount: null }).success).toBe(true);
    for (const bad of [
      { definitionId: 0 },
      { definitionId: 1.5 },
      { capAmount: -1 },
      { capAmount: 1e12 },
      { periodKind: 3 },
      { alertThreshold: 1.1 },
      { currency: 'xof' },
      { currency: 'XOFF' },
      { inconnu: true },
      { tenantId: 2 },
    ]) {
      expect(updateWfBudgetSchema.safeParse(bad).success).toBe(false);
    }
  });
});

describe('AgentAdminService.setEmergencyStop', () => {
  it('active : arrêt global avec date, auteur et motif ; journalisé', async () => {
    const { service, f } = build();
    const dto = await as(() => service.setEmergencyStop({ active: true, reason: '  Dérive de coût  ' }, admin));
    expect(dto).toMatchObject({ definitionId: null, emergencyStop: true, emergencyStopBy: 10, emergencyStopReason: 'Dérive de coût' });
    expect(dto.emergencyStopAt).not.toBeNull();
    const entry = lastAudit(f);
    expect(entry.objectRef).toBe('wf_budget:global');
    expect(JSON.parse(String(entry.oldValue ?? '{}')).emergencyStop).toBe(false);
    expect(JSON.parse(String(entry.newValue ?? '{}')).emergencyStop).toBe(true);
  });

  it('inactive : remise à faux, date / auteur / motif effacés', async () => {
    const { service } = build({ emergencyStop: true, emergencyStopAt: NOW, emergencyStopBy: 3, emergencyStopReason: 'x' });
    const dto = await as(() => service.setEmergencyStop({ active: false }, admin));
    expect(dto).toMatchObject({ emergencyStop: false, emergencyStopAt: null, emergencyStopBy: null, emergencyStopReason: null });
  });

  it('idempotent : répéter l’état demandé n’écrit ni ne journalise rien', async () => {
    const { service, f } = build({ emergencyStop: true, emergencyStopAt: NOW, emergencyStopBy: 3, emergencyStopReason: 'x' });
    const dto = await as(() => service.setEmergencyStop({ active: true, reason: 'autre' }, admin));
    expect(dto).toMatchObject({ emergencyStop: true, emergencyStopBy: 3, emergencyStopReason: 'x' });
    expect(updates(f)).toEqual([]);
    expect(audits(f)).toHaveLength(0);
    const off = build();
    await as(() => off.service.setEmergencyStop({ active: false }, admin));
    expect(updates(off.f)).toEqual([]);
  });

  it('arrêt d’un workflow : crée la ligne si besoin, ne touche pas la ligne globale', async () => {
    const { service, f } = build();
    const dto = await as(() => service.setEmergencyStop({ definitionId: 5, active: true }, admin));
    expect(dto).toMatchObject({ definitionId: 5, emergencyStop: true });
    expect(f.row(T1, null)?.emergencyStop).toBe(false);
    expect(lastAudit(f).objectRef).toBe('wf_budget:definition:5');
  });

  it('définition inconnue => 404', async () => {
    const { service } = build();
    await expect(as(() => service.setEmergencyStop({ definitionId: 999, active: true }, admin))).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});

describe('AgentAdminService : budget et arrêt d’urgence propres au tenant de la requête', () => {
  it('l’arrêt d’urgence global du tenant 1 n’apparaît pas chez le tenant 2 (ligne globale créée pour lui)', async () => {
    const { service, f } = build();
    await as(() => service.setEmergencyStop({ active: true, reason: 'stop' }, admin), T1);
    expect(await as(() => service.status(admin2), T2)).toMatchObject({ emergencyStopGlobal: false });
    expect(await as(() => service.status(admin), T1)).toMatchObject({ emergencyStopGlobal: true });
    expect(f.row(T2, null)).toMatchObject({ tenantId: T2, emergencyStop: false });
    expect(f.row(T1, null)).toMatchObject({ emergencyStop: true });
  });

  it('le plafond du tenant 2 se règle sur sa propre ligne ; celle du tenant 1 est intacte', async () => {
    const { service, f } = build({ capAmount: '10' });
    const dto = await as(() => service.updateBudget({ capAmount: 99, currency: 'EUR' }, admin2), T2);
    expect(dto).toMatchObject({ capAmount: '99.0000', currency: 'EUR' });
    expect(f.row(T2, null)).toMatchObject({ capAmount: '99.0000', currency: 'EUR' });
    expect(f.row(T1, null)).toMatchObject({ capAmount: '10', currency: 'XOF' });
    const overview1 = await as(() => service.getBudget(admin), T1);
    expect(overview1.global).toMatchObject({ capAmount: '10', currency: 'XOF' });
  });

  it('un workflow d’un autre tenant est introuvable (404 identique à un workflow inexistant), rien n’est écrit', async () => {
    const { service, f } = build();
    const errs: unknown[] = [];
    for (const definitionId of [50, 999]) {
      await as(() => service.updateBudget({ definitionId, capAmount: 1 }, admin), T1).catch((e: unknown) => errs.push(e));
      await as(() => service.setEmergencyStop({ definitionId, active: true }, admin), T1).catch((e: unknown) => errs.push(e));
    }
    expect(errs).toHaveLength(4);
    for (const e of errs) {
      expect(e).toBeInstanceOf(NotFoundException);
      expect((e as Error).message).toBe((errs[0] as Error).message);
    }
    expect(f.budgets().filter((r) => r.definitionId !== null)).toHaveLength(0);
    expect(audits(f)).toHaveLength(0);
  });

  it('la ligne de workflow du tenant 1 n’est ni lue ni modifiée depuis le tenant 2', async () => {
    const { service, f } = build({}, [[5, { capAmount: '7' }]]);
    const overview2 = await as(() => service.getBudget(admin2), T2);
    expect(overview2.workflows).toEqual([]);
    await expect(as(() => service.updateBudget({ definitionId: 5, capAmount: 1 }, admin2), T2)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(as(() => service.setEmergencyStop({ definitionId: 5, active: true }, admin2), T2)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(f.row(T1, 5)).toMatchObject({ capAmount: '7', emergencyStop: false });
  });

  it('chaque changement est journalisé dans le tenant de la requête, sans référence à l’autre', async () => {
    const { service, f } = build();
    await as(() => service.setEmergencyStop({ active: true }, admin), T1);
    await as(() => service.updateBudget({ capAmount: 3 }, admin2), T2);
    await as(() => service.updateBudget({ definitionId: 50, capAmount: 4 }, admin2), T2);
    const rows = audits(f) as Record<string, unknown>[];
    expect(rows.map((r) => [r.tenantId, r.objectRef, r.userGroupId])).toEqual([
      [T1, 'wf_budget:global', 10],
      [T2, 'wf_budget:global', 20],
      [T2, 'wf_budget:definition:50', 20],
    ]);
    for (const r of rows) {
      expect(String(r.oldValue ?? '')).not.toContain('tenant');
      expect(String(r.newValue)).not.toContain('tenant');
    }
  });
});

describe('toBudgetDto', () => {
  it('sérialise dates en texte et nombres en chaîne', () => {
    const row = {
      wfBudgetId: 1,
      definitionId: null,
      periodKind: 0,
      periodStart: new Date('2026-11-01T00:00:00.000Z'),
      capAmount: null,
      consumedAmount: '0',
      consumedTokens: 9007199254740993n,
      alertThreshold: '0.8',
      currency: 'XOF',
      emergencyStop: true,
      emergencyStopAt: NOW,
      emergencyStopBy: null,
      emergencyStopReason: null,
      updatedAt: NOW,
      updatedBy: null,
    };
    const dto = toBudgetDto(row as never);
    expect(dto.consumedTokens).toBe('9007199254740993');
    expect(dto.emergencyStopAt).toBe('2026-11-21T10:00:00.000Z');
    expect(dto.updatedAt).toBe('2026-11-21T10:00:00.000Z');
  });
});
