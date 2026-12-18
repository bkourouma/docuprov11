import { Reflector } from '@nestjs/core';
import { PLATFORM_ROUTE_KEY } from '../auth/platform-route.decorator';
import { TenantAiOperatorController } from './tenant-ai-operator.controller';

describe('TenantAiOperatorController', () => {
  it('est marqué @PlatformRoute', () => {
    expect(new Reflector().get(PLATFORM_ROUTE_KEY, TenantAiOperatorController)).toBe(true);
  });

  it('GET et PUT délèguent au service, l’auteur venant du jeton plateforme', async () => {
    const service = { get: jest.fn().mockResolvedValue({ ok: 1 }), update: jest.fn().mockResolvedValue({ ok: 2 }) };
    const ctrl = new TenantAiOperatorController(service as never);
    await expect(ctrl.get(3)).resolves.toEqual({ ok: 1 });
    const user = { tokenType: 'platform', isOperator: true, accountId: 7, username: 'op', fullName: 'Opé' };
    await ctrl.update(3, { provider: 'x' }, user as never);
    expect(service.update).toHaveBeenCalledWith(3, { provider: 'x' }, { accountId: 7, label: 'Opé' });
  });

  it('refuse une identité qui n’est pas un exploitant', () => {
    const ctrl = new TenantAiOperatorController({ update: jest.fn() } as never);
    expect(() => ctrl.update(3, {}, { tokenType: 'tenant', userId: 1 } as never)).toThrow();
  });
});
