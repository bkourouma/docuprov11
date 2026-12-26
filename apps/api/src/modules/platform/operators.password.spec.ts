/* eslint-disable @typescript-eslint/no-explicit-any */
import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import bcrypt from 'bcrypt';
import { getTenantScope } from '@archivage/db';
import { OperatorsService } from './operators.service';
import { OperatorsController } from './operators.controller';
import { changeOperatorPasswordSchema } from './operators.dto';
import type { OperatorActor } from './platform-actor';
import * as authCache from '../auth/auth-cache';
import type { AuthUser } from '../auth/auth.types';

const actor: OperatorActor = { accountId: 4, label: 'Exploitant' };
const CURRENT = 'mot-de-passe-actuel-1';
const NEXT = 'nouveau-mot-de-passe-12';

interface Row {
  passwordHash: string | null;
  isOperator: boolean;
  isDisabled: boolean;
}

function setup(row: Row | null) {
  const scopes: (string | undefined)[] = [];
  const updates: Record<string, unknown>[] = [];
  const audits: Record<string, unknown>[] = [];
  const db: any = {
    account: {
      findUnique: jest.fn(() => {
        scopes.push(getTenantScope()?.kind);
        return Promise.resolve(row);
      }),
      update: jest.fn((args: { data: Record<string, unknown> }) => {
        updates.push(args.data);
        return Promise.resolve({ accountId: actor.accountId });
      }),
    },
    $transaction: jest.fn((fn: (tx: unknown) => unknown): unknown => {
      scopes.push(getTenantScope()?.kind);
      return fn(db);
    }),
  };
  const audit = { record: jest.fn((entry: Record<string, unknown>) => { audits.push(entry); return Promise.resolve(); }) };
  const service = new OperatorsService(db as never, audit as never);
  return { service, db, updates, audits, scopes };
}

describe('Exploitant : changement de son propre mot de passe', () => {
  it('schéma : 12 à 72 caractères, champs inconnus refusés', () => {
    expect(changeOperatorPasswordSchema.safeParse({ currentPassword: 'x', newPassword: 'court' }).success).toBe(false);
    expect(changeOperatorPasswordSchema.safeParse({ currentPassword: 'x', newPassword: 'a'.repeat(73) }).success).toBe(false);
    expect(changeOperatorPasswordSchema.safeParse({ currentPassword: 'x', newPassword: NEXT }).success).toBe(true);
    expect(changeOperatorPasswordSchema.safeParse({ currentPassword: 'x', newPassword: NEXT, accountId: 1 }).success).toBe(false);
  });

  it('change le mot de passe, lève mustChangePwd, ne touche pas sessionEpoch, en contexte plateforme', async () => {
    const hash = await bcrypt.hash(CURRENT, 4);
    const { service, updates, audits, scopes } = setup({ passwordHash: hash, isOperator: true, isDisabled: false });
    const spy = jest.spyOn(authCache, 'invalidateAuthCache');
    await expect(service.changeOwnPassword({ currentPassword: CURRENT, newPassword: NEXT }, actor)).resolves.toEqual({ changed: true });
    expect(updates).toHaveLength(1);
    expect(updates[0].mustChangePwd).toBe(false);
    expect(updates[0]).not.toHaveProperty('sessionEpoch');
    expect(await bcrypt.compare(NEXT, updates[0].passwordHash as string)).toBe(true);
    expect(scopes.every((s) => s === 'platform')).toBe(true);
    expect(audits[0]).toMatchObject({ actorAccountId: 4, action: 'operator.password_change' });
    expect(JSON.stringify(audits)).not.toContain(NEXT);
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });

  it('refuse un nouveau mot de passe identique à l’actuel, sans rien écrire', async () => {
    const hash = await bcrypt.hash(CURRENT, 4);
    const { service, updates } = setup({ passwordHash: hash, isOperator: true, isDisabled: false });
    await expect(service.changeOwnPassword({ currentPassword: CURRENT, newPassword: CURRENT }, actor)).rejects.toThrow(
      'Le nouveau mot de passe doit être différent de l’actuel.',
    );
    expect(updates).toHaveLength(0);
  });

  it('refuse un mot de passe actuel incorrect, sans rien écrire', async () => {
    const hash = await bcrypt.hash(CURRENT, 4);
    const { service, updates } = setup({ passwordHash: hash, isOperator: true, isDisabled: false });
    await expect(service.changeOwnPassword({ currentPassword: 'autre-mot-de-passe', newPassword: NEXT }, actor)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(updates).toHaveLength(0);
  });

  it.each([
    ['compte absent', null],
    ['qualité retirée', { passwordHash: 'h', isOperator: false, isDisabled: false }],
    ['compte désactivé', { passwordHash: 'h', isOperator: true, isDisabled: true }],
    ['sans mot de passe', { passwordHash: null, isOperator: true, isDisabled: false }],
  ] as const)('refuse (session révoquée) : %s', async (_label, row) => {
    const { service, updates } = setup(row as Row | null);
    await expect(service.changeOwnPassword({ currentPassword: CURRENT, newPassword: NEXT }, actor)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(updates).toHaveLength(0);
  });

  it('la route lit l’identité du jeton, jamais le corps', async () => {
    const operators = { changeOwnPassword: jest.fn().mockResolvedValue({ changed: true }) };
    const controller = new OperatorsController(operators as never);
    const user = { tokenType: 'platform', isOperator: true, accountId: 4, username: 'op', fullName: 'Op' } as unknown as AuthUser;
    await controller.changeOwnPassword({ currentPassword: CURRENT, newPassword: NEXT }, user);
    expect(operators.changeOwnPassword).toHaveBeenCalledWith({ currentPassword: CURRENT, newPassword: NEXT }, { accountId: 4, label: 'Op' });
    const tenantUser = { tokenType: 'tenant', isOperator: false, accountId: 4, username: 'x' } as unknown as AuthUser;
    expect(() => controller.changeOwnPassword({ currentPassword: CURRENT, newPassword: NEXT }, tenantUser)).toThrow(UnauthorizedException);
  });
});
