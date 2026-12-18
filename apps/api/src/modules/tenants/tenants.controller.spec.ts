import { UnauthorizedException } from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types';
import { PLATFORM_ROUTE_KEY } from '../auth/platform-route.decorator';
import { TenantsController } from './tenants.controller';

const operator = {
  userId: 0,
  username: 'chef',
  isAdmin: false,
  userGroupId: null,
  fullName: 'Chef Op',
  tokenType: 'platform',
  isOperator: true,
  accountId: 5,
} as AuthUser;
const actor = { accountId: 5, label: 'Chef Op' };

const tenantUser = { ...operator, tokenType: 'tenant', isOperator: false, tenantId: 3 } as AuthUser;

const validBody = {
  name: 'Cabinet Exemple',
  slug: 'cabinet-exemple',
  firstAdmin: { mode: 'invitation', name: 'Premier Admin', email: 'admin@exemple.test' },
} as never;

function setup() {
  const tenants = { list: jest.fn().mockResolvedValue({}), get: jest.fn().mockResolvedValue({}), update: jest.fn().mockResolvedValue({}) };
  const provisioning = { create: jest.fn().mockResolvedValue({}) };
  const lifecycle = { suspend: jest.fn().mockResolvedValue({}), reactivate: jest.fn().mockResolvedValue({}) };
  const admins = {
    listAdmins: jest.fn().mockResolvedValue([]),
    listPendingInvitations: jest.fn().mockResolvedValue([]),
    inviteAdmin: jest.fn().mockResolvedValue({}),
    resendInvitation: jest.fn().mockResolvedValue({}),
    revokeInvitation: jest.fn().mockResolvedValue(undefined),
    createDirectAdmin: jest.fn().mockResolvedValue({}),
  };
  const controller = new TenantsController(tenants as never, provisioning as never, lifecycle as never, admins as never);
  return { tenants, provisioning, lifecycle, admins, controller };
}

describe('TenantsController', () => {
  it('est une route exploitant', () => {
    expect(Reflect.getMetadata(PLATFORM_ROUTE_KEY, TenantsController)).toBe(true);
  });

  describe('création : clé de création', () => {
    const created = (provisioning: { create: jest.Mock }) => provisioning.create.mock.calls[0] as [{ creationKey?: string }, unknown];

    it("l'en-tête Idempotency-Key tient lieu de creationKey quand le corps n'en a pas", async () => {
      const { provisioning, controller } = setup();
      await controller.create(validBody, 'cle-entete-1234', operator);
      expect(created(provisioning)[0].creationKey).toBe('cle-entete-1234');
    });

    it('la creationKey du corps l\'emporte sur l\'en-tête', async () => {
      const { provisioning, controller } = setup();
      await controller.create({ ...(validBody as object), creationKey: 'cle-du-corps-1' } as never, 'cle-entete-1234', operator);
      expect(created(provisioning)[0].creationKey).toBe('cle-du-corps-1');
    });

    it('ignore un en-tête de moins de 8 caractères', async () => {
      const { provisioning, controller } = setup();
      await controller.create(validBody, '1234567', operator);
      expect(created(provisioning)[0]).not.toHaveProperty('creationKey');
    });

    it('accepte un en-tête de 8 caractères exactement', async () => {
      const { provisioning, controller } = setup();
      await controller.create(validBody, '12345678', operator);
      expect(created(provisioning)[0].creationKey).toBe('12345678');
    });

    it("n'ajoute rien sans en-tête", async () => {
      const { provisioning, controller } = setup();
      await controller.create(validBody, undefined, operator);
      expect(created(provisioning)[0]).not.toHaveProperty('creationKey');
    });

    it('tronque un en-tête de plus de 100 caractères à 100', async () => {
      const { provisioning, controller } = setup();
      await controller.create(validBody, 'k'.repeat(150), operator);
      expect(created(provisioning)[0].creationKey).toBe('k'.repeat(100));
    });

    it("transmet l'auteur lu sur l'identité", async () => {
      const { provisioning, controller } = setup();
      await controller.create(validBody, undefined, operator);
      expect(provisioning.create).toHaveBeenCalledWith(validBody, actor);
    });
  });

  describe('auteur', () => {
    it("refuse une identité qui n'est pas un exploitant, sans appeler le service", () => {
      const { tenants, provisioning, lifecycle, admins, controller } = setup();
      const attempts: Array<() => unknown> = [
        () => controller.create(validBody, undefined, tenantUser),
        () => controller.update(1, { name: 'Autre nom' } as never, tenantUser),
        () => controller.suspend(1, { reason: 'motif' } as never, tenantUser),
        () => controller.reactivate(1, { reason: 'motif' } as never, tenantUser),
        () => controller.invite(1, {} as never, tenantUser),
        () => controller.resend(1, 2, tenantUser),
        () => controller.revoke(1, 2, tenantUser),
        () => controller.createDirectAdmin(1, {} as never, tenantUser),
      ];
      for (const attempt of attempts) expect(attempt).toThrow(UnauthorizedException);
      expect(provisioning.create).not.toHaveBeenCalled();
      expect(tenants.update).not.toHaveBeenCalled();
      expect(lifecycle.suspend).not.toHaveBeenCalled();
      expect(lifecycle.reactivate).not.toHaveBeenCalled();
      for (const fn of Object.values(admins)) expect(fn).not.toHaveBeenCalled();
    });

    it('refuse une identité absente ou sans compte', () => {
      const { controller } = setup();
      expect(() => controller.resend(1, 2, undefined as never)).toThrow(UnauthorizedException);
      expect(() => controller.resend(1, 2, { ...operator, accountId: undefined } as never)).toThrow(UnauthorizedException);
    });
  });

  describe('délégation', () => {
    it('list', async () => {
      const { tenants, controller } = setup();
      const query = { status: 'active' } as never;
      await controller.list(query);
      expect(tenants.list).toHaveBeenCalledWith(query);
    });

    it('get', async () => {
      const { tenants, controller } = setup();
      await controller.get(4);
      expect(tenants.get).toHaveBeenCalledWith(4);
    });

    it('update', async () => {
      const { tenants, controller } = setup();
      const body = { name: 'Nouveau nom' } as never;
      await controller.update(4, body, operator);
      expect(tenants.update).toHaveBeenCalledWith(4, body, actor);
    });

    it('suspend et reactivate passent le motif et l\'auteur', async () => {
      const { lifecycle, controller } = setup();
      await controller.suspend(4, { reason: 'impayé' } as never, operator);
      expect(lifecycle.suspend).toHaveBeenCalledWith(4, 'impayé', actor);
      await controller.reactivate(4, { reason: 'régularisé' } as never, operator);
      expect(lifecycle.reactivate).toHaveBeenCalledWith(4, 'régularisé', actor);
    });

    it('administrateurs et invitations', async () => {
      const { admins, controller } = setup();
      await controller.listAdmins(4);
      expect(admins.listAdmins).toHaveBeenCalledWith(4);
      await controller.listInvitations(4);
      expect(admins.listPendingInvitations).toHaveBeenCalledWith(4);

      const invite = { name: 'N', email: 'n@exemple.test' } as never;
      await controller.invite(4, invite, operator);
      expect(admins.inviteAdmin).toHaveBeenCalledWith(4, invite, actor);

      await controller.resend(4, 9, operator);
      expect(admins.resendInvitation).toHaveBeenCalledWith(4, 9, actor);

      await controller.revoke(4, 9, operator);
      expect(admins.revokeInvitation).toHaveBeenCalledWith(4, 9, actor);

      const direct = { login: 'a.b', firstName: 'A', lastName: 'B' } as never;
      await controller.createDirectAdmin(4, direct, operator);
      expect(admins.createDirectAdmin).toHaveBeenCalledWith(4, direct, actor);
    });
  });
});
