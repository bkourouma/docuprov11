// Contrôle des clés étrangères scalaires entre tenants : collecte (fonction pure), vérification
// groupée et crochet de l'extension, SANS base de données (existence simulée).
import {
  collectForeignKeyRefs,
  createTenantQueryHandler,
  FOREIGN_KEY_CHUNK_SIZE,
  runAsPlatform,
  runAsTenant,
  TenantForeignKeyError,
  TenantViolationError,
  verifyForeignKeys,
  type DmmfDatamodelLike,
  type DmmfFieldLike,
  type ForeignKeyExistence,
  type TenantScope,
} from '@archivage/db';

import type { ArgumentsHost } from '@nestjs/common';
import { NotFoundException } from '@nestjs/common';

import { AllExceptionsFilter } from '../all-exceptions.filter';

type Field = DmmfFieldLike;

const id = (name: string, type = 'Int'): Field => ({ name, kind: 'scalar', type, isRequired: true });
const int = (name: string, type = 'Int'): Field => ({ name, kind: 'scalar', type, isRequired: false });
const text = (name: string): Field => ({ name, kind: 'scalar', type: 'String', isRequired: true });
const owns = (type: string, name: string, from: string[], to: string[]): Field => ({
  name,
  kind: 'object',
  type,
  isList: false,
  relationName: `${name}To${type}`,
  relationFromFields: from,
  relationToFields: to,
});
const back = (type: string, name: string): Field => ({
  name,
  kind: 'object',
  type,
  isList: true,
  relationName: `${name}To${type}`,
  relationFromFields: [],
  relationToFields: [],
});
const tenantRel = (): Field => owns('Tenant', 'tenant', ['tenantId'], ['tenantId']);

/** Dossier (auto-référence), Document (FK dossier, auteur, catégorie commune), pièce jointe à clé 64 bits. */
const DATAMODEL: DmmfDatamodelLike = {
  models: [
    { name: 'Tenant', fields: [id('tenantId')] },
    { name: 'Account', fields: [id('accountId')] },
    { name: 'IntercalaireCategory', fields: [id('categoryId')] },
    {
      name: 'Person',
      fields: [id('personId'), int('tenantId'), text('name'), tenantRel()],
    },
    {
      name: 'Dossier',
      fields: [
        id('dossierId'),
        int('tenantId'),
        int('parentId'),
        int('ownerAccountId'),
        text('label'),
        tenantRel(),
        owns('Dossier', 'parent', ['parentId'], ['dossierId']),
        owns('Account', 'owner', ['ownerAccountId'], ['accountId']),
        back('Dossier', 'children'),
        back('Document', 'documents'),
      ],
    },
    {
      name: 'Document',
      fields: [
        id('documentId'),
        int('tenantId'),
        int('dossierId'),
        int('authorId'),
        int('categoryId'),
        text('title'),
        tenantRel(),
        owns('Dossier', 'dossier', ['dossierId'], ['dossierId']),
        owns('Person', 'author', ['authorId'], ['personId']),
        owns('IntercalaireCategory', 'category', ['categoryId'], ['categoryId']),
        back('DocumentVersion', 'versions'),
      ],
    },
    {
      name: 'DocumentVersion',
      fields: [
        id('versionId'),
        int('tenantId'),
        int('documentId'),
        int('createdById'),
        tenantRel(),
        owns('Document', 'document', ['documentId'], ['documentId']),
        owns('Person', 'createdBy', ['createdById'], ['personId']),
      ],
    },
    { name: 'Blob', fields: [id('blobId', 'BigInt'), int('tenantId'), tenantRel()] },
    {
      name: 'Attachment',
      fields: [
        id('attachmentId'),
        int('tenantId'),
        int('blobId', 'BigInt'),
        tenantRel(),
        owns('Blob', 'blob', ['blobId'], ['blobId']),
      ],
    },
  ],
};

const tenantScope = (tenantId = 1): TenantScope => ({
  kind: 'tenant',
  ctx: { tenantId, userId: null, accountId: null, isOperator: false },
});
const platformScope = (unscoped: boolean): TenantScope => ({ kind: 'platform', unscoped });

function collect(model: string, operation: string, args: unknown, scope: TenantScope = tenantScope()) {
  return collectForeignKeyRefs(model, operation, args, scope, DATAMODEL).map((ref) => ({
    model: ref.model,
    field: ref.field,
    values: [...ref.values].sort(),
  }));
}

describe('collectForeignKeyRefs : collecte (fonction pure)', () => {
  it('create : la clé scalaire vers un modèle tenant est relevée', () => {
    expect(collect('Document', 'create', { data: { title: 'a', tenantId: 1, dossierId: 5 } })).toEqual([
      { model: 'Dossier', field: 'dossierId', values: [5] },
    ]);
  });

  it('valeurs nulles ou absentes : rien à vérifier', () => {
    expect(
      collect('Document', 'create', {
        data: { title: 'a', tenantId: 1, dossierId: null, authorId: undefined },
      }),
    ).toEqual([]);
    expect(collect('Document', 'create', { data: { title: 'a', tenantId: 1 } })).toEqual([]);
  });

  it('cibles non tenant (plateforme, commun, Tenant) ignorées', () => {
    expect(
      collect('Dossier', 'create', {
        data: { label: 'd', tenantId: 1, ownerAccountId: 77 },
      }),
    ).toEqual([]);
    expect(
      collect('Document', 'create', { data: { title: 'a', tenantId: 1, categoryId: 3 } }),
    ).toEqual([]);
  });

  it('plusieurs clés vers des modèles différents : un groupe par modèle cible', () => {
    expect(
      collect('Document', 'create', {
        data: { title: 'a', tenantId: 1, dossierId: 5, authorId: 9 },
      }).map((r) => r.model),
    ).toEqual(['Dossier', 'Person']);
  });

  it('createMany et createManyAndReturn : valeurs dédupliquées sur toutes les lignes', () => {
    const data = [
      { title: 'a', tenantId: 1, dossierId: 5 },
      { title: 'b', tenantId: 1, dossierId: 5, authorId: 2 },
      { title: 'c', tenantId: 1, dossierId: 6, authorId: 2 },
      { title: 'd', tenantId: 1, dossierId: null },
    ];
    const expected = [
      { model: 'Dossier', field: 'dossierId', values: [5, 6] },
      { model: 'Person', field: 'personId', values: [2] },
    ];
    expect(collect('Document', 'createMany', { data })).toEqual(expected);
    expect(collect('Document', 'createManyAndReturn', { data })).toEqual(expected);
  });

  it('createMany : une ligne qui référence une autre ligne du même lot n’est pas vérifiée', () => {
    const rows = [
      { dossierId: 100, label: 'racine', tenantId: 1 },
      { dossierId: 101, label: 'fils', tenantId: 1, parentId: 100 },
    ];
    expect(collect('Dossier', 'createMany', { data: rows })).toEqual([]);
    // Une référence hors du lot reste vérifiée.
    expect(
      collect('Dossier', 'createMany', {
        data: [...rows, { dossierId: 102, label: 'x', tenantId: 1, parentId: 7 }],
      }),
    ).toEqual([{ model: 'Dossier', field: 'dossierId', values: [7] }]);
  });

  it('create : référence à sa propre clé explicite non vérifiée', () => {
    expect(
      collect('Dossier', 'create', { data: { dossierId: 40, parentId: 40, label: 'x', tenantId: 1 } }),
    ).toEqual([]);
  });

  it('update : valeur directe et { set } ; { set: null } ignoré', () => {
    expect(collect('Document', 'update', { where: { documentId: 1 }, data: { dossierId: 8 } })).toEqual([
      { model: 'Dossier', field: 'dossierId', values: [8] },
    ]);
    expect(
      collect('Document', 'update', { where: { documentId: 1 }, data: { dossierId: { set: 9 } } }),
    ).toEqual([{ model: 'Dossier', field: 'dossierId', values: [9] }]);
    expect(
      collect('Document', 'update', { where: { documentId: 1 }, data: { dossierId: { set: null } } }),
    ).toEqual([]);
    expect(collect('Document', 'update', { where: { documentId: 1 }, data: { dossierId: null } })).toEqual([]);
  });

  it('update : une expression autre que { set } sur une clé étrangère est refusée', () => {
    expect(() =>
      collect('Document', 'update', {
        where: { documentId: 1 },
        data: { dossierId: { increment: 1 } },
      }),
    ).toThrow(TenantViolationError);
  });

  it('updateMany et updateManyAndReturn', () => {
    for (const operation of ['updateMany', 'updateManyAndReturn']) {
      expect(collect('Document', operation, { where: {}, data: { authorId: 4 } })).toEqual([
        { model: 'Person', field: 'personId', values: [4] },
      ]);
    }
  });

  it('upsert : create et update sont tous deux relevés', () => {
    expect(
      collect('Document', 'upsert', {
        where: { documentId: 1 },
        create: { title: 'a', tenantId: 1, dossierId: 5 },
        update: { dossierId: 6, authorId: { set: 3 } },
      }),
    ).toEqual([
      { model: 'Dossier', field: 'dossierId', values: [5, 6] },
      { model: 'Person', field: 'personId', values: [3] },
    ]);
  });

  it('écritures imbriquées : create, createMany, connectOrCreate, update, updateMany, upsert', () => {
    const refs = collect('Dossier', 'update', {
      where: { dossierId: 1 },
      data: {
        label: 'x',
        documents: {
          create: [{ title: 'a', authorId: 11 }],
          createMany: { data: [{ title: 'b', authorId: 12 }, { title: 'c', authorId: 12 }] },
          connectOrCreate: { where: { documentId: 3 }, create: { title: 'd', authorId: 13 } },
          update: { where: { documentId: 4 }, data: { authorId: 14 } },
          updateMany: { where: {}, data: { authorId: 15 } },
          upsert: {
            where: { documentId: 5 },
            create: { title: 'e', authorId: 16 },
            update: { authorId: 17 },
          },
          connect: { documentId: 6 },
          delete: { documentId: 7 },
        },
      },
    });
    expect(refs).toEqual([{ model: 'Person', field: 'personId', values: [11, 12, 13, 14, 15, 16, 17] }]);
  });

  it('écriture imbriquée à deux niveaux (create dans create)', () => {
    expect(
      collect('Dossier', 'create', {
        data: {
          label: 'x',
          tenantId: 1,
          documents: {
            create: { title: 'a', authorId: 2, versions: { create: { createdById: 3 } } },
          },
        },
      }),
    ).toEqual([
      { model: 'Person', field: 'personId', values: [2, 3] },
    ]);
  });

  it('update imbriqué d’une relation « un » : données directes', () => {
    expect(
      collect('Document', 'update', {
        where: { documentId: 1 },
        data: { dossier: { update: { parentId: 21 } } },
      }),
    ).toEqual([{ model: 'Dossier', field: 'dossierId', values: [21] }]);
  });

  it('création imbriquée d’un parent et de son enfant avec clé explicite : non vérifiée', () => {
    expect(
      collect('Document', 'create', {
        data: {
          documentId: 70,
          title: 'a',
          tenantId: 1,
          versions: { create: [{ documentId: 70 }] },
        },
      }),
    ).toEqual([]);
  });

  it('clés 64 bits : dédupliquées, sans conversion', () => {
    expect(
      collect('Attachment', 'createMany', {
        data: [{ blobId: 5n }, { blobId: 5n }, { blobId: 6n }],
      }),
    ).toEqual([{ model: 'Blob', field: 'blobId', values: [5n, 6n] }]);
  });

  it('lectures et suppressions : aucune collecte', () => {
    for (const operation of [
      'findMany',
      'findUnique',
      'findFirst',
      'count',
      'aggregate',
      'groupBy',
      'delete',
      'deleteMany',
    ]) {
      expect(collect('Document', operation, { where: { dossierId: 5 }, data: { dossierId: 5 } })).toEqual([]);
    }
  });

  it('opération brute (sans modèle) et modèles non tenant : aucune collecte', () => {
    expect(collectForeignKeyRefs(undefined, '$queryRaw', {}, tenantScope(), DATAMODEL)).toEqual([]);
    expect(collect('IntercalaireCategory', 'create', { data: { categoryId: 1 } })).toEqual([]);
    expect(collect('Account', 'create', { data: { accountId: 1 } })).toEqual([]);
  });

  it('contexte plateforme (avec ou sans unscoped), recherche d’authentification, aucun contexte : exempté', () => {
    const args = { data: { title: 'a', dossierId: 5 } };
    expect(collect('Document', 'create', args, platformScope(true))).toEqual([]);
    expect(collect('Document', 'create', args, platformScope(false))).toEqual([]);
    expect(
      collectForeignKeyRefs('Document', 'create', args, { kind: 'auth-lookup', accountId: 1 }, DATAMODEL),
    ).toEqual([]);
    expect(collectForeignKeyRefs('Document', 'create', args, undefined, DATAMODEL)).toEqual([]);
  });

  it('clé composite : avec tenantId ignorée (garantie par la base), sinon refusée', () => {
    const composite = (from: string[]): DmmfDatamodelLike => ({
      models: [
        { name: 'Tenant', fields: [id('tenantId')] },
        { name: 'Parent', fields: [id('parentId'), int('tenantId'), tenantRel()] },
        {
          name: 'Child',
          fields: [
            id('childId'),
            int('tenantId'),
            int('parentId'),
            int('otherId'),
            tenantRel(),
            owns('Parent', 'parent', from, ['tenantId', 'parentId'].slice(0, from.length)),
          ],
        },
      ],
    });
    expect(
      collectForeignKeyRefs('Child', 'create', { data: { tenantId: 1, parentId: 3 } }, tenantScope(), composite(['tenantId', 'parentId'])),
    ).toEqual([]);
    expect(() =>
      collectForeignKeyRefs('Child', 'create', { data: { parentId: 3 } }, tenantScope(), composite(['parentId', 'otherId'])),
    ).toThrow(TenantViolationError);
  });
});

describe('verifyForeignKeys : vérification groupée', () => {
  const refs = (values: number[]) => [{ model: 'Dossier', field: 'dossierId', values: new Set(values) }];

  it('aucune référence : la fonction d’existence n’est jamais appelée', async () => {
    const existence = jest.fn();
    await verifyForeignKeys([], 1, existence);
    expect(existence).not.toHaveBeenCalled();
  });

  it('une requête par modèle cible, filtrée par le tenant fourni', async () => {
    const existence = jest.fn<ReturnType<ForeignKeyExistence>, Parameters<ForeignKeyExistence>>(
      async ({ values }) => new Set(values.map(String)),
    );
    await verifyForeignKeys(
      [...refs([1, 2, 3]), { model: 'Person', field: 'personId', values: new Set([9]) }],
      42,
      existence,
    );
    expect(existence).toHaveBeenCalledTimes(2);
    expect(existence).toHaveBeenNthCalledWith(1, { model: 'Dossier', field: 'dossierId', values: [1, 2, 3] }, 42);
    expect(existence).toHaveBeenNthCalledWith(2, { model: 'Person', field: 'personId', values: [9] }, 42);
  });

  it('découpe par paquets de 1000 valeurs', async () => {
    const values = Array.from({ length: 2500 }, (_, i) => i + 1);
    const sizes: number[] = [];
    await verifyForeignKeys(refs(values), 1, async (q) => {
      sizes.push(q.values.length);
      return new Set(q.values.map(String));
    });
    expect(FOREIGN_KEY_CHUNK_SIZE).toBe(1000);
    expect(sizes).toEqual([1000, 1000, 500]);
  });

  it('valeur absente : TenantForeignKeyError au message générique, sans identifiant ni modèle', async () => {
    const error = await verifyForeignKeys(refs([1, 2]), 1, async () => new Set(['1'])).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(TenantForeignKeyError);
    expect(error).toBeInstanceOf(TenantViolationError);
    const message = (error as Error).message;
    expect(message).toBe('Élément introuvable.');
    expect(message).not.toMatch(/Dossier|dossierId|\b2\b/);
  });

  it('mode parallèle : mêmes résultats', async () => {
    const existence: ForeignKeyExistence = async (q) =>
      new Set(q.model === 'Person' ? [] : q.values.map(String));
    await expect(
      verifyForeignKeys(refs([1]), 1, existence, { parallel: true }),
    ).resolves.toBeUndefined();
    await expect(
      verifyForeignKeys(
        [...refs([1]), { model: 'Person', field: 'personId', values: new Set([2]) }],
        1,
        existence,
        { parallel: true },
      ),
    ).rejects.toBeInstanceOf(TenantForeignKeyError);
  });
});

describe('crochet de l’extension : contrôle avant l’exécution', () => {
  const run = jest.fn(async (args: unknown) => args);
  const hook = (existence?: ForeignKeyExistence) =>
    createTenantQueryHandler({ dmmf: DATAMODEL, foreignKeys: existence });
  const call = (
    handler: ReturnType<typeof hook>,
    model: string,
    operation: string,
    args: unknown,
  ) => handler({ model, operation, args, query: run as never });

  beforeEach(() => run.mockClear());

  it('clé vers une ligne du tenant : l’écriture est exécutée', async () => {
    const existence = jest.fn<ReturnType<ForeignKeyExistence>, Parameters<ForeignKeyExistence>>(
      async ({ values }) => new Set(values.map(String)),
    );
    await runAsTenant(7, () =>
      call(hook(existence), 'Document', 'create', { data: { title: 'a', dossierId: 5 } }),
    );
    expect(existence).toHaveBeenCalledWith({ model: 'Dossier', field: 'dossierId', values: [5] }, 7);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('clé vers une ligne absente ou d’un autre tenant : refus, aucune écriture', async () => {
    const existence: ForeignKeyExistence = async () => new Set();
    await expect(
      runAsTenant(7, () =>
        call(hook(existence), 'Document', 'update', {
          where: { documentId: 1 },
          data: { dossierId: 5 },
        }),
      ),
    ).rejects.toBeInstanceOf(TenantForeignKeyError);
    expect(run).not.toHaveBeenCalled();
  });

  it('aucune clé à vérifier ou lecture : la fonction d’existence n’est jamais appelée', async () => {
    const existence = jest.fn(async () => new Set<string>());
    const handler = hook(existence);
    await runAsTenant(7, () => call(handler, 'Document', 'create', { data: { title: 'a' } }));
    await runAsTenant(7, () => call(handler, 'Document', 'create', { data: { title: 'a', dossierId: null } }));
    await runAsTenant(7, () => call(handler, 'Document', 'findMany', { where: { dossierId: 5 } }));
    await runAsTenant(7, () => call(handler, 'Document', 'deleteMany', { where: { dossierId: 5 } }));
    expect(existence).not.toHaveBeenCalled();
    expect(run).toHaveBeenCalledTimes(4);
  });

  it('sans moyen de vérifier : une clé à contrôler est refusée', async () => {
    await expect(
      runAsTenant(7, () => call(hook(), 'Document', 'create', { data: { title: 'a', dossierId: 5 } })),
    ).rejects.toBeInstanceOf(TenantViolationError);
    expect(run).not.toHaveBeenCalled();
  });

  it('contexte plateforme unscoped (seeds, reprise) : aucune vérification', async () => {
    const existence = jest.fn(async () => new Set<string>());
    await runAsPlatform(
      () => call(hook(existence), 'Document', 'create', { data: { title: 'a', dossierId: 5 } }),
      { unscoped: true, reason: 'test' },
    );
    expect(existence).not.toHaveBeenCalled();
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('createMany avec une ligne fautive : refus de l’ensemble', async () => {
    const existence: ForeignKeyExistence = async ({ values }) =>
      new Set(values.filter((v) => v !== 99).map(String));
    await expect(
      runAsTenant(7, () =>
        call(hook(existence), 'Document', 'createMany', {
          data: [
            { title: 'a', dossierId: 1 },
            { title: 'b', dossierId: 99 },
          ],
        }),
      ),
    ).rejects.toBeInstanceOf(TenantForeignKeyError);
    expect(run).not.toHaveBeenCalled();
  });
});

describe('réponse HTTP à une clé étrangère introuvable', () => {
  function respond(exception: unknown): { status: number; body: unknown } {
    const out: { status: number; body: unknown } = { status: 0, body: undefined };
    const host = {
      switchToHttp: () => ({
        getResponse: () => ({
          status: (code: number) => ({
            json: (body: unknown) => {
              out.status = code;
              out.body = body;
            },
          }),
        }),
      }),
    } as unknown as ArgumentsHost;
    new AllExceptionsFilter().catch(exception, host);
    return out;
  }

  it('404 générique, sans modèle ni identifiant', () => {
    const response = respond(new TenantForeignKeyError());
    expect(response.status).toBe(404);
    expect(response.body).toEqual({ code: 404, message: 'Élément introuvable' });
  });

  it('même forme qu’un 404 ordinaire (code et clés de la réponse)', () => {
    const ordinary = respond(new NotFoundException('Document introuvable'));
    const response = respond(new TenantForeignKeyError());
    expect(response.status).toBe(ordinary.status);
    expect(Object.keys(response.body as object)).toEqual(Object.keys(ordinary.body as object));
  });

  it('une autre violation de cloisonnement reste une erreur serveur générique', () => {
    const response = respond(new TenantViolationError('détail interne'));
    expect(response.status).toBe(500);
    expect(response.body).toEqual({ code: 500, message: 'Internal server error' });
  });
});
