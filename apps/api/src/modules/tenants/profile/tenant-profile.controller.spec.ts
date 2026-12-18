import { ForbiddenException, UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import { GUARDS_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { AdminGuard } from '../../auth/admin.guard';
import type { AuthUser } from '../../auth/auth.types';
import { TenantProfileController } from './tenant-profile.controller';

const admin = (tenantId: number | undefined): AuthUser =>
  ({ userId: 3, username: 'adm', isAdmin: true, userGroupId: 7, fullName: ' Admin A ', tenantId }) as AuthUser;

function setup() {
  const service = {
    get: jest.fn().mockResolvedValue({ name: 'Alpha' }),
    update: jest.fn().mockResolvedValue({ name: 'Alpha 2' }),
  };
  return { service, controller: new TenantProfileController(service as never) };
}

describe('TenantProfileController', () => {
  it('est protégé par AdminGuard sous tenant/profile', () => {
    expect(Reflect.getMetadata(PATH_METADATA, TenantProfileController)).toBe('tenant/profile');
    expect(Reflect.getMetadata(GUARDS_METADATA, TenantProfileController)).toContain(AdminGuard);
  });

  it("AdminGuard refuse un utilisateur qui n'est pas administrateur", () => {
    const ctx = { switchToHttp: () => ({ getRequest: () => ({ user: { ...admin(1), isAdmin: false } }) }) } as ExecutionContext;
    expect(() => new AdminGuard().canActivate(ctx)).toThrow(ForbiddenException);
  });

  it("lit et modifie toujours le tenant de l'identité", async () => {
    const { service, controller } = setup();
    await controller.get(admin(5));
    expect(service.get).toHaveBeenCalledWith(5);
    await controller.update({ name: 'Alpha 2' }, admin(5));
    expect(service.update).toHaveBeenCalledWith(5, { name: 'Alpha 2' }, { userGroupId: 7, actorFullName: 'Admin A' });
  });

  it("refuse une identité sans tenant, sans appeler le service", () => {
    const { service, controller } = setup();
    expect(() => controller.get(admin(undefined))).toThrow(UnauthorizedException);
    expect(() => controller.update({ name: 'X1' }, admin(undefined))).toThrow(UnauthorizedException);
    expect(service.get).not.toHaveBeenCalled();
    expect(service.update).not.toHaveBeenCalled();
  });

  it("ignore un identifiant de tenant glissé dans le corps : seul celui de l'identité est utilisé", async () => {
    const { service, controller } = setup();
    await controller.update({ name: 'Alpha 2', tenantId: 99 } as never, admin(5));
    expect(service.update.mock.calls[0]![0]).toBe(5);
  });
});
