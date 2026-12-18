// Transformation des arguments Prisma par le cloisonnement (`scopeArgs`), sans base de données,
// contre un DMMF « fixture ».
import {
  scopeArgs,
  TenantContextMissingError,
  TenantViolationError,
  type TenantScope,
} from '@archivage/db';

import { FAKE_DATAMODEL } from './tenant-dmmf.fake';

const A = 11;
const B = 22;
const tenant = (tenantId: number): TenantScope => ({
  kind: 'tenant',
  ctx: { tenantId, userId: 1, accountId: 1, isOperator: false },
});
const platform: TenantScope = { kind: 'platform', unscoped: false };
const unscoped: TenantScope = { kind: 'platform', unscoped: true, reason: 'test' };

function scope(
  model: string | undefined,
  operation: string,
  args: unknown,
  s: TenantScope | undefined,
) {
  return scopeArgs(model, operation, args, s, FAKE_DATAMODEL) as Record<string, unknown>;
}

describe('scopeArgs — absence de contexte', () => {
  it.each([
    ['Document', 'findMany'],
    ['Document', 'create'],
    ['IntercalaireCategory', 'findMany'],
    ['Tenant', 'findMany'],
    [undefined, '$queryRaw'],
    [undefined, '$executeRawUnsafe'],
    [undefined, '$queryRawTyped'],
  ])('%s.%s sans contexte lève TenantContextMissingError', (model, operation) => {
    expect(() => scope(model, operation, {}, undefined)).toThrow(TenantContextMissingError);
  });

  it('opération brute : contexte tenant ou plateforme accepté, arguments intacts', () => {
    const args = { sql: 'SELECT 1' };
    expect(scope(undefined, '$queryRaw', args, tenant(A))).toBe(args);
    expect(scope(undefined, '$executeRaw', args, platform)).toBe(args);
  });
});

describe('scopeArgs — lectures en contexte tenant', () => {
  it.each(['findUnique', 'findUniqueOrThrow'])(
    '%s : tenantId au niveau supérieur du where unique',
    (op) => {
      expect(scope('Document', op, { where: { documentId: 5 } }, tenant(A))).toEqual({
        where: { documentId: 5, tenantId: A },
      });
    },
  );

  it.each(['findFirst', 'findFirstOrThrow', 'findMany', 'count', 'aggregate', 'groupBy'])(
    '%s : AND entre l’ancien where et tenantId',
    (op) => {
      expect(scope('Document', op, { where: { title: 'Contrat' } }, tenant(A))).toEqual({
        where: { AND: [{ title: 'Contrat' }, { tenantId: A }] },
      });
    },
  );

  it('findMany sans where : where = { tenantId }', () => {
    expect(scope('Document', 'findMany', undefined, tenant(B))).toEqual({ where: { tenantId: B } });
    expect(scope('Document', 'findMany', { where: {} }, tenant(B))).toEqual({
      where: { tenantId: B },
    });
  });

  it('findMany : le cursor est aussi restreint au tenant', () => {
    expect(
      scope('Document', 'findMany', { cursor: { documentId: 9 }, take: 10 }, tenant(A)),
    ).toEqual({
      cursor: { documentId: 9, tenantId: A },
      take: 10,
      where: { tenantId: A },
    });
  });

  it('where unique avec un tenantId explicite d’un autre tenant : condition ajoutée, résultat vide (pas d’erreur)', () => {
    expect(
      scope('Document', 'findUnique', { where: { documentId: 5, tenantId: B } }, tenant(A)),
    ).toEqual({
      where: { documentId: 5, tenantId: B, AND: [{ tenantId: A }] },
    });
  });

  it('where unique avec le tenantId courant : inchangé', () => {
    const args = { where: { documentId: 5, tenantId: A } };
    expect(scope('Document', 'findUnique', args, tenant(A))).toEqual(args);
  });

  it('ne modifie pas les arguments reçus', () => {
    const args = { where: { documentId: 5 }, include: { versions: true } };
    const copy = JSON.parse(JSON.stringify(args));
    scope('Document', 'findUnique', args, tenant(A));
    expect(args).toEqual(copy);
  });

  it('include entre modèles tenant : inchangé (cohérence par clé étrangère)', () => {
    expect(
      scope(
        'Document',
        'findMany',
        { include: { versions: { include: { files: true } } } },
        tenant(A),
      ),
    ).toEqual({ where: { tenantId: A }, include: { versions: { include: { files: true } } } });
  });

  it('catalogue commun lu en contexte tenant : sa relation liste vers un modèle tenant est filtrée', () => {
    expect(scope('WfTool', 'findMany', { include: { grants: true } }, tenant(A))).toEqual({
      include: { grants: { where: { tenantId: A } } },
    });
    expect(scope('WfTool', 'findMany', { select: { _count: true } }, tenant(A))).toEqual({
      select: { _count: { select: { grants: { where: { tenantId: A } } } } },
    });
  });

  it('modèle tenant → modèle plateforme → modèle tenant : la liste revenant au tenant est filtrée', () => {
    expect(
      scope(
        'Membership',
        'findMany',
        { include: { account: { include: { memberships: true } } } },
        tenant(A),
      ),
    ).toEqual({
      where: { tenantId: A },
      include: { account: { include: { memberships: { where: { tenantId: A } } } } },
    });
  });
});

describe('scopeArgs — écritures en contexte tenant', () => {
  it('create : tenantId imposé', () => {
    expect(scope('DocumentType', 'create', { data: { label: 'Facture' } }, tenant(A))).toEqual({
      data: { label: 'Facture', tenantId: A },
    });
  });

  it('create : tenantId identique accepté, différent refusé', () => {
    expect(
      scope('DocumentType', 'create', { data: { label: 'x', tenantId: A } }, tenant(A)),
    ).toEqual({
      data: { label: 'x', tenantId: A },
    });
    expect(() =>
      scope('DocumentType', 'create', { data: { label: 'x', tenantId: B } }, tenant(A)),
    ).toThrow(TenantViolationError);
  });

  it('create en saisie « checked » (relation propriétaire présente) : rattachement par la relation tenant', () => {
    expect(
      scope(
        'Document',
        'create',
        { data: { title: 'T', documentType: { connect: { documentTypeId: 3 } } } },
        tenant(A),
      ),
    ).toEqual({
      data: {
        title: 'T',
        documentType: { connect: { documentTypeId: 3, tenantId: A } },
        tenant: { connect: { tenantId: A } },
      },
    });
  });

  it('create : relation tenant explicite vers un autre tenant refusée', () => {
    expect(() =>
      scope(
        'Document',
        'create',
        { data: { title: 'T', tenant: { connect: { tenantId: B } } } },
        tenant(A),
      ),
    ).toThrow(TenantViolationError);
    expect(() =>
      scope(
        'Document',
        'create',
        { data: { title: 'T', tenant: { create: { name: 'X' } } } },
        tenant(A),
      ),
    ).toThrow(TenantViolationError);
  });

  it.each(['createMany', 'createManyAndReturn'])('%s : tenantId imposé sur chaque ligne', (op) => {
    expect(
      scope(
        'DocumentType',
        op,
        { data: [{ label: 'a' }, { label: 'b' }], skipDuplicates: true },
        tenant(A),
      ),
    ).toEqual({
      data: [
        { label: 'a', tenantId: A },
        { label: 'b', tenantId: A },
      ],
      skipDuplicates: true,
    });
    expect(() =>
      scope('DocumentType', op, { data: [{ label: 'a' }, { label: 'b', tenantId: B }] }, tenant(A)),
    ).toThrow(TenantViolationError);
  });

  it('update : where unique étendu, données parcourues', () => {
    expect(
      scope('Document', 'update', { where: { documentId: 5 }, data: { title: 'N' } }, tenant(A)),
    ).toEqual({
      where: { documentId: 5, tenantId: A },
      data: { title: 'N' },
    });
  });

  it('update : changer tenantId est refusé (valeur ou { set })', () => {
    expect(() =>
      scope('Document', 'update', { where: { documentId: 5 }, data: { tenantId: B } }, tenant(A)),
    ).toThrow(TenantViolationError);
    expect(() =>
      scope('Document', 'updateMany', { where: {}, data: { tenantId: { set: B } } }, tenant(A)),
    ).toThrow(TenantViolationError);
    expect(() =>
      scope(
        'Document',
        'update',
        { where: { documentId: 5 }, data: { tenant: { connect: { tenantId: B } } } },
        tenant(A),
      ),
    ).toThrow(TenantViolationError);
  });

  it.each(['updateMany', 'updateManyAndReturn', 'deleteMany'])('%s : AND avec tenantId', (op) => {
    expect(scope('Document', op, { where: { title: 'X' } }, tenant(A)).where).toEqual({
      AND: [{ title: 'X' }, { tenantId: A }],
    });
  });

  it('delete : where unique étendu', () => {
    expect(scope('Document', 'delete', { where: { documentId: 5 } }, tenant(A))).toEqual({
      where: { documentId: 5, tenantId: A },
    });
  });

  it('upsert : where étendu, create imposé, update vérifié', () => {
    expect(
      scope(
        'DocumentType',
        'upsert',
        { where: { documentTypeId: 4 }, create: { label: 'L' }, update: { label: 'L2' } },
        tenant(A),
      ),
    ).toEqual({
      where: { documentTypeId: 4, tenantId: A },
      create: { label: 'L', tenantId: A },
      update: { label: 'L2' },
    });
    expect(() =>
      scope(
        'DocumentType',
        'upsert',
        { where: { documentTypeId: 4 }, create: { label: 'L', tenantId: B }, update: {} },
        tenant(A),
      ),
    ).toThrow(TenantViolationError);
  });
});

describe('scopeArgs — écritures imbriquées en contexte tenant', () => {
  it('document → versions → fichiers : tenantId à chaque niveau, connect restreint au tenant', () => {
    const out = scope(
      'Document',
      'create',
      {
        data: {
          title: 'Rapport',
          versions: {
            create: {
              versionNumber: 1,
              files: {
                create: [
                  { originalName: 'a.pdf', fileType: { connect: { fileTypeId: 7 } } },
                  { originalName: 'b.pdf', fileTypeId: 7 },
                ],
              },
            },
          },
        },
      },
      tenant(A),
    );
    expect(out).toEqual({
      data: {
        title: 'Rapport',
        tenantId: A,
        versions: {
          create: {
            versionNumber: 1,
            tenantId: A,
            files: {
              create: [
                {
                  originalName: 'a.pdf',
                  fileType: { connect: { fileTypeId: 7, tenantId: A } },
                  tenant: { connect: { tenantId: A } },
                },
                { originalName: 'b.pdf', fileTypeId: 7, tenantId: A },
              ],
            },
          },
        },
      },
    });
  });

  it('createMany imbriqué : tenantId imposé', () => {
    const out = scope(
      'Document',
      'create',
      {
        data: {
          title: 'T',
          versions: { createMany: { data: [{ versionNumber: 1 }, { versionNumber: 2 }] } },
        },
      },
      tenant(A),
    );
    expect(out.data).toEqual({
      title: 'T',
      tenantId: A,
      versions: {
        createMany: {
          data: [
            { versionNumber: 1, tenantId: A },
            { versionNumber: 2, tenantId: A },
          ],
        },
      },
    });
  });

  it('création imbriquée avec un tenantId d’un autre tenant : refusée', () => {
    expect(() =>
      scope(
        'Document',
        'create',
        { data: { title: 'T', versions: { create: { versionNumber: 1, tenantId: B } } } },
        tenant(A),
      ),
    ).toThrow(TenantViolationError);
  });

  it('update imbriqué : connect, connectOrCreate, update, updateMany, upsert, delete, deleteMany, set, disconnect', () => {
    const out = scope(
      'Document',
      'update',
      {
        where: { documentId: 1 },
        data: {
          documentType: {
            connectOrCreate: { where: { documentTypeId: 2 }, create: { label: 'Nouveau' } },
          },
          versions: {
            connect: [{ documentVersionId: 3 }],
            set: [{ documentVersionId: 3 }],
            disconnect: { documentVersionId: 4 },
            update: { where: { documentVersionId: 5 }, data: { versionNumber: 2 } },
            updateMany: { where: { versionNumber: 1 }, data: { versionNumber: 9 } },
            upsert: {
              where: { documentVersionId: 6 },
              create: { versionNumber: 1 },
              update: { versionNumber: 3 },
            },
            delete: [{ documentVersionId: 7 }],
            deleteMany: {},
          },
        },
      },
      tenant(A),
    );
    expect(out).toEqual({
      where: { documentId: 1, tenantId: A },
      data: {
        documentType: {
          connectOrCreate: {
            where: { documentTypeId: 2, tenantId: A },
            create: { label: 'Nouveau', tenantId: A },
          },
        },
        versions: {
          connect: [{ documentVersionId: 3, tenantId: A }],
          set: [{ documentVersionId: 3, tenantId: A }],
          disconnect: { documentVersionId: 4, tenantId: A },
          update: { where: { documentVersionId: 5, tenantId: A }, data: { versionNumber: 2 } },
          updateMany: {
            where: { AND: [{ versionNumber: 1 }, { tenantId: A }] },
            data: { versionNumber: 9 },
          },
          upsert: {
            where: { documentVersionId: 6, tenantId: A },
            create: { versionNumber: 1, tenantId: A },
            update: { versionNumber: 3 },
          },
          delete: [{ documentVersionId: 7, tenantId: A }],
          deleteMany: { tenantId: A },
        },
      },
    });
  });

  it('relation « un » : update direct ou { where, data }, delete booléen conservé', () => {
    const out = scope(
      'DocumentVersion',
      'update',
      { where: { documentVersionId: 1 }, data: { document: { update: { title: 'Z' } } } },
      tenant(A),
    );
    expect(out.data).toEqual({ document: { update: { title: 'Z' } } });
    expect(() =>
      scope(
        'DocumentVersion',
        'update',
        {
          where: { documentVersionId: 1 },
          data: { document: { update: { data: { tenantId: B } } } },
        },
        tenant(A),
      ),
    ).toThrow(TenantViolationError);
  });

  it('modèle commun imbriqué : connect accepté intact, création refusée', () => {
    expect(
      scope(
        'Document',
        'create',
        { data: { title: 'T', category: { connect: { categoryId: 1 } } } },
        tenant(A),
      ).data,
    ).toEqual({
      title: 'T',
      category: { connect: { categoryId: 1 } },
      tenant: { connect: { tenantId: A } },
    });
    expect(() =>
      scope(
        'Document',
        'create',
        { data: { title: 'T', category: { create: { label: 'X' } } } },
        tenant(A),
      ),
    ).toThrow(TenantViolationError);
  });

  it('modèle plateforme imbriqué : mise à jour refusée', () => {
    expect(() =>
      scope(
        'Membership',
        'update',
        { where: { membershipId: 1 }, data: { account: { update: { login: 'x' } } } },
        tenant(A),
      ),
    ).toThrow(TenantViolationError);
  });

  it('opération imbriquée inconnue : refusée', () => {
    expect(() =>
      scope(
        'Document',
        'update',
        { where: { documentId: 1 }, data: { versions: { teleport: {} } } },
        tenant(A),
      ),
    ).toThrow(TenantViolationError);
  });
});

describe('scopeArgs — modèles plateforme, communs, non classés', () => {
  it('modèle plateforme : refusé en contexte tenant, libre (non filtré) en contexte plateforme', () => {
    expect(() => scope('Tenant', 'findMany', {}, tenant(A))).toThrow(TenantViolationError);
    expect(() => scope('Account', 'findUnique', { where: { accountId: 1 } }, tenant(A))).toThrow(
      TenantViolationError,
    );
    // TenantInvitation porte un tenantId mais reste plateforme : jamais filtré.
    expect(scope('TenantInvitation', 'findMany', { where: { email: 'a@b.c' } }, platform)).toEqual({
      where: { email: 'a@b.c' },
    });
  });

  it('modèle tenant en contexte plateforme : refusé, sauf modèle accessible à l’exploitant (sans filtre)', () => {
    expect(() => scope('Document', 'findMany', {}, platform)).toThrow(TenantViolationError);
    expect(() => scope('Document', 'create', { data: { title: 'x' } }, platform)).toThrow(
      TenantViolationError,
    );
    expect(scope('ScanAgentKey', 'findFirst', { where: { fingerprint: 'f' } }, platform)).toEqual({
      where: { fingerprint: 'f' },
    });
    expect(
      scope('ScanAgentKey', 'create', { data: { fingerprint: 'f', tenantId: A } }, platform),
    ).toEqual({
      data: { fingerprint: 'f', tenantId: A },
    });
  });

  it('contexte plateforme : inclure un modèle tenant est refusé, compter est permis', () => {
    expect(() => scope('Tenant', 'findMany', { include: { documents: true } }, platform)).toThrow(
      TenantViolationError,
    );
    expect(
      scope(
        'Tenant',
        'findMany',
        { select: { _count: { select: { memberships: true } } } },
        platform,
      ),
    ).toEqual({
      select: { _count: { select: { memberships: true } } },
    });
  });

  it('contexte plateforme : écriture imbriquée dans un modèle tenant refusée', () => {
    expect(() =>
      scope(
        'Tenant',
        'create',
        { data: { name: 'X', documents: { create: { title: 't' } } } },
        platform,
      ),
    ).toThrow(TenantViolationError);
  });

  it('catalogue commun : lu partout, écrit seulement en contexte plateforme', () => {
    expect(scope('IntercalaireCategory', 'findMany', { where: { label: 'x' } }, tenant(A))).toEqual(
      {
        where: { label: 'x' },
      },
    );
    expect(scope('IntercalaireCategory', 'findMany', {}, platform)).toEqual({});
    for (const op of [
      'create',
      'update',
      'upsert',
      'delete',
      'createMany',
      'updateMany',
      'deleteMany',
    ]) {
      expect(() => scope('IntercalaireCategory', op, { data: {} }, tenant(A))).toThrow(
        TenantViolationError,
      );
    }
    expect(scope('IntercalaireCategory', 'create', { data: { label: 'x' } }, platform)).toEqual({
      data: { label: 'x' },
    });
  });

  it('journal de la plateforme : seule la création est permise, même sans filtrage', () => {
    expect(scope('PlatformAudit', 'create', { data: { action: 'a' } }, platform)).toEqual({
      data: { action: 'a' },
    });
    for (const op of ['update', 'updateMany', 'upsert', 'delete', 'deleteMany', 'createMany']) {
      expect(() => scope('PlatformAudit', op, {}, platform)).toThrow(TenantViolationError);
      expect(() => scope('PlatformAudit', op, {}, unscoped)).toThrow(TenantViolationError);
    }
  });

  it('contexte plateforme sans filtrage (reprise) : tout passe tel quel', () => {
    const args = { where: { title: 'x' } };
    expect(scope('Document', 'findMany', args, unscoped)).toBe(args);
    expect(scope('Orphan', 'create', args, unscoped)).toBe(args);
  });

  it('modèle non classé ou inconnu : refusé dans tout contexte filtré', () => {
    expect(() => scope('Orphan', 'findMany', {}, tenant(A))).toThrow(TenantViolationError);
    expect(() => scope('Orphan', 'findMany', {}, platform)).toThrow(TenantViolationError);
    expect(() => scope('Ghost', 'findMany', {}, tenant(A))).toThrow(TenantViolationError);
  });

  it('opération inconnue : refusée', () => {
    expect(() => scope('Document', 'findRaw', {}, tenant(A))).toThrow(TenantViolationError);
  });

  it('les messages ne nomment jamais un tenant', () => {
    try {
      scope('DocumentType', 'create', { data: { label: 'x', tenantId: B } }, tenant(A));
      throw new Error('aurait dû lever');
    } catch (error) {
      expect((error as Error).message).not.toMatch(new RegExp(`\\b(${A}|${B})\\b`));
    }
  });
});
