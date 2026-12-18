import { PATH_METADATA } from '@nestjs/common/constants';
import { UnauthorizedException } from '@nestjs/common';
import { OperatorsController } from './operators.controller';
import { PLATFORM_ROUTE_KEY } from '../auth/platform-route.decorator';
import type { AuthUser } from '../auth/auth.types';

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

function setup() {
  const service = {
    list: jest.fn().mockResolvedValue([]),
    create: jest.fn().mockResolvedValue({ accountId: 9 }),
    deactivate: jest.fn().mockResolvedValue({ accountId: 2 }),
    reactivate: jest.fn().mockResolvedValue({ accountId: 2 }),
  };
  return { service, controller: new OperatorsController(service as never) };
}

describe('OperatorsController', () => {
  it('est une route exploitant sous platform/operators', () => {
    expect(Reflect.getMetadata(PLATFORM_ROUTE_KEY, OperatorsController)).toBe(true);
    expect(Reflect.getMetadata(PATH_METADATA, OperatorsController)).toBe('platform/operators');
  });

  it("transmet l'auteur lu sur l'identité de la requête", async () => {
    const { service, controller } = setup();
    const dto = { login: 'x.y', firstName: 'A', lastName: 'B', password: 'mot-de-passe-solide-1' };
    await controller.create(dto, operator);
    expect(service.create).toHaveBeenCalledWith(dto, { accountId: 5, label: 'Chef Op' });
    await controller.deactivate(2, operator);
    expect(service.deactivate).toHaveBeenCalledWith(2, { accountId: 5, label: 'Chef Op' });
    await controller.reactivate(2, operator);
    expect(service.reactivate).toHaveBeenCalledWith(2, { accountId: 5, label: 'Chef Op' });
  });

  it("refuse une identité qui n'est pas un exploitant, sans appeler le service", () => {
    const { service, controller } = setup();
    const tenantUser = { ...operator, tokenType: 'tenant', isOperator: false } as AuthUser;
    expect(() => controller.deactivate(2, tenantUser)).toThrow(UnauthorizedException);
    expect(service.deactivate).not.toHaveBeenCalled();
  });

  it('liste via le service', async () => {
    const { service, controller } = setup();
    await controller.list();
    expect(service.list).toHaveBeenCalledTimes(1);
  });
});
