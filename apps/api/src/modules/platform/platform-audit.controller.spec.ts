import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA, ROUTE_ARGS_METADATA } from '@nestjs/common/constants';
import { PLATFORM_ROUTE_KEY } from '../auth/platform-route.decorator';
import { PlatformAuditController } from './platform-audit.controller';

type Pipe = { transform: (value: unknown) => unknown };

/** Tube de validation attaché au paramètre `@Query()` de la méthode `list`. */
function queryPipe(): Pipe {
  const args = Reflect.getMetadata(ROUTE_ARGS_METADATA, PlatformAuditController, 'list') as Record<
    string,
    { pipes: Pipe[] }
  >;
  const pipes = Object.values(args).flatMap((a) => a.pipes);
  expect(pipes).toHaveLength(1);
  return pipes[0]!;
}

describe('PlatformAuditController', () => {
  it('est une route exploitant sous platform/audit', () => {
    expect(Reflect.getMetadata(PLATFORM_ROUTE_KEY, PlatformAuditController)).toBe(true);
    expect(Reflect.getMetadata(PATH_METADATA, PlatformAuditController)).toBe('platform/audit');
  });

  it("n'expose aucune route d'écriture : GET seulement", () => {
    const proto = PlatformAuditController.prototype as unknown as Record<string, unknown>;
    const methods = Object.getOwnPropertyNames(proto)
      .filter((name) => name !== 'constructor' && typeof proto[name] === 'function')
      .map((name) => Reflect.getMetadata(METHOD_METADATA, proto[name] as object) as number | undefined);
    expect(methods.length).toBeGreaterThan(0);
    for (const method of methods) expect(method).toBe(RequestMethod.GET);
  });

  it('délègue la liste au service avec la requête validée', async () => {
    const audit = { list: jest.fn().mockResolvedValue({ items: [] }) };
    const controller = new PlatformAuditController(audit as never);
    const query = { tenantId: 3, limit: 10 };
    await expect(controller.list(query)).resolves.toEqual({ items: [] });
    expect(audit.list).toHaveBeenCalledWith(query);
  });

  describe('validation de la requête', () => {
    it('accepte une requête vide et convertit les nombres reçus en texte', () => {
      const pipe = queryPipe();
      expect(pipe.transform({})).toEqual({});
      expect(
        pipe.transform({ tenantId: '3', actorAccountId: '5', action: ' tenant.create ', before: '123', limit: '50' }),
      ).toEqual({ tenantId: 3, actorAccountId: 5, action: 'tenant.create', before: '123', limit: 50 });
    });

    it.each(['abc', '-1', '1.5', '', '1234567890123456789'])('refuse before = %p', (before) => {
      expect(() => queryPipe().transform({ before })).toThrow();
    });

    it('accepte before numérique', () => {
      expect(queryPipe().transform({ before: '9007199254740993' })).toEqual({ before: '9007199254740993' });
    });

    it.each(['0', '201', '-3', '2.5', 'beaucoup'])('refuse limit = %p', (limit) => {
      expect(() => queryPipe().transform({ limit })).toThrow();
    });

    it.each([['1'], ['200']])('accepte limit = %p', (limit) => {
      expect(queryPipe().transform({ limit })).toEqual({ limit: Number(limit) });
    });

    it('refuse les champs inconnus', () => {
      expect(() => queryPipe().transform({ details: 'x' })).toThrow();
      expect(() => queryPipe().transform({ limit: '10', order: 'asc' })).toThrow();
    });

    it('refuse un identifiant de tenant ou de compte non positif', () => {
      expect(() => queryPipe().transform({ tenantId: '0' })).toThrow();
      expect(() => queryPipe().transform({ actorAccountId: '-2' })).toThrow();
    });

    it('refuse une action vide ou trop longue', () => {
      expect(() => queryPipe().transform({ action: '   ' })).toThrow();
      expect(() => queryPipe().transform({ action: 'a'.repeat(81) })).toThrow();
    });
  });
});
