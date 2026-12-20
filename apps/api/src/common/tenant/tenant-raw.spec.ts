// Helpers du SQL brut cloisonné.
import {
  Prisma,
  runAsPlatform,
  runAsTenant,
  sqlTenantFilter,
  TenantContextMissingError,
  withTenantId,
} from '@archivage/db';

describe('SQL brut : helpers tenant', () => {
  it('sqlTenantFilter : condition paramétrée sur le tenant courant, avec ou sans alias', () => {
    runAsTenant(42, () => {
      const filter = sqlTenantFilter('d');
      expect(filter.sql).toBe('"d"."tenant_id" = ?');
      expect(filter.values).toEqual([42]);
      expect(sqlTenantFilter().sql).toBe('"tenant_id" = ?');

      const query = Prisma.sql`SELECT d.document_id FROM document d WHERE ${sqlTenantFilter('d')} AND d.title = ${'x'}`;
      expect(query.sql).toBe(
        'SELECT d.document_id FROM document d WHERE "d"."tenant_id" = ? AND d.title = ?',
      );
      expect(query.values).toEqual([42, 'x']);
    });
  });

  it('sqlTenantFilter : alias non conforme refusé (pas d’injection par l’alias)', () => {
    runAsTenant(1, () => {
      expect(() => sqlTenantFilter('d" OR 1=1 --')).toThrow(TypeError);
      expect(() => sqlTenantFilter('')).toThrow(TypeError);
    });
  });

  it('withTenantId : passe le tenant courant', () => {
    expect(runAsTenant(8, () => withTenantId((id) => id * 2))).toBe(16);
  });

  it('hors contexte tenant (y compris plateforme) : TenantContextMissingError', () => {
    expect(() => sqlTenantFilter('d')).toThrow(TenantContextMissingError);
    expect(() => withTenantId((id) => id)).toThrow(TenantContextMissingError);
    runAsPlatform(() => {
      expect(() => sqlTenantFilter()).toThrow(TenantContextMissingError);
      expect(() => withTenantId((id) => id)).toThrow(TenantContextMissingError);
    });
  });
});
