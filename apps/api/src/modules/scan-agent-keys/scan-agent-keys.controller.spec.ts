import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { AdminGuard } from '../auth/admin.guard';
import { ALLOW_SCAN_AGENT_KEY } from '../auth/scan-agent-key.decorator';
import { ScanAgentKeysController } from './scan-agent-keys.controller';
import { createScanAgentKeySchema } from './scan-agent-keys.dto';

const ctx = (user: unknown) =>
  ({ switchToHttp: () => ({ getRequest: () => ({ user }) }) }) as unknown as ExecutionContext;

describe('ScanAgentKeysController', () => {
  it('AdminGuard protège toute la classe', () => {
    const guards = Reflect.getMetadata('__guards__', ScanAgentKeysController) as unknown[];
    expect(guards).toContain(AdminGuard);
  });

  it("aucune route n'accepte une clé d'agent", () => {
    const reflector = new Reflector();
    const proto = ScanAgentKeysController.prototype as unknown as Record<string, () => void>;
    const handlers = ['list', 'create', 'renew', 'revoke'];
    for (const h of handlers) {
      expect(typeof proto[h]).toBe('function');
      expect(reflector.get(ALLOW_SCAN_AGENT_KEY, proto[h])).toBeUndefined();
    }
    expect(reflector.get(ALLOW_SCAN_AGENT_KEY, ScanAgentKeysController)).toBeUndefined();
  });

  it('un utilisateur non administrateur est refusé, un administrateur passe', () => {
    const guard = new AdminGuard();
    expect(() => guard.canActivate(ctx({ isAdmin: false }))).toThrow(ForbiddenException);
    expect(() => guard.canActivate(ctx({ isScanAgent: true, isAdmin: false }))).toThrow(ForbiddenException);
    expect(() => guard.canActivate(ctx(undefined))).toThrow(ForbiddenException);
    expect(guard.canActivate(ctx({ isAdmin: true }))).toBe(true);
  });

  it('valide le corps : nom rogné, 1 à 200 caractères, champ inconnu refusé', () => {
    const pipe = new ZodValidationPipe(createScanAgentKeySchema);
    expect(pipe.transform({ name: '  Poste 1  ' })).toEqual({ name: 'Poste 1' });
    expect(() => pipe.transform({ name: '   ' })).toThrow();
    expect(() => pipe.transform({ name: 'x'.repeat(201) })).toThrow();
    expect(() => pipe.transform({ name: 'ok', tenantId: 2 })).toThrow();
    expect(() => pipe.transform({})).toThrow();
  });

  it('délègue au service avec l’utilisateur courant', async () => {
    const service = {
      list: jest.fn().mockResolvedValue('L'),
      create: jest.fn().mockResolvedValue('C'),
      renew: jest.fn().mockResolvedValue('R'),
      revoke: jest.fn().mockResolvedValue(undefined),
    };
    const c = new ScanAgentKeysController(service as never);
    const user = { userId: 1, username: 'a', isAdmin: true, userGroupId: 1 };
    expect(await c.list(user)).toBe('L');
    expect(await c.create(user, { name: 'n' })).toBe('C');
    expect(await c.renew(user, 4)).toBe('R');
    await c.revoke(user, 4);
    expect(service.create).toHaveBeenCalledWith(user, 'n');
    expect(service.revoke).toHaveBeenCalledWith(user, 4);
  });
});
