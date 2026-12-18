import { Reflector } from '@nestjs/core';
import { PLATFORM_ROUTE_KEY } from '../auth/platform-route.decorator';
import type { AuthUser } from '../auth/auth.types';
import { ConnectorRootsController } from './connector-roots.controller';

const operator = {
  userId: 0,
  username: 'ops',
  tokenType: 'platform',
  isOperator: true,
  accountId: 5,
} as unknown as AuthUser;

describe('ConnectorRootsController', () => {
  it('porte @PlatformRoute', () => {
    expect(new Reflector().get<boolean>(PLATFORM_ROUTE_KEY, ConnectorRootsController)).toBe(true);
  });

  it('délègue avec l’auteur issu du jeton exploitant', async () => {
    const service = {
      list: jest.fn().mockResolvedValue([]),
      create: jest.fn().mockResolvedValue({ connectorRootId: 1 }),
      remove: jest.fn().mockResolvedValue(undefined),
    };
    const controller = new ConnectorRootsController(service as never);
    await controller.list({ tenantId: 3 });
    expect(service.list).toHaveBeenCalledWith(3);
    const dto = { tenantId: 3, kind: 'host' as const, value: 'nas' };
    await controller.create(dto, operator);
    expect(service.create).toHaveBeenCalledWith(dto, expect.objectContaining({ accountId: 5 }));
    await controller.remove(7, operator);
    expect(service.remove).toHaveBeenCalledWith(7, expect.objectContaining({ accountId: 5 }));
  });

  it('refuse une identité qui n’est pas exploitant', async () => {
    const controller = new ConnectorRootsController({ remove: jest.fn() } as never);
    await expect(
      controller.remove(1, { userId: 1, username: 'u', tokenType: 'tenant' } as unknown as AuthUser),
    ).rejects.toThrow();
  });
});
