// Cloisonnement par tenant du module `doc-versions` : faux client en mémoire dont chaque appel
// passe par le VRAI crochet de l'extension, coffre de fichiers réel sous un répertoire temporaire.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { runAsTenant, Prisma, type DmmfDatamodelLike } from '@archivage/db';
import { createFakeClient, InMemoryDb } from '../../common/tenant/in-memory-prisma.fake';
import type { FakeField } from '../../common/tenant/tenant-dmmf.fake';
import type { AuthUser } from '../auth/auth.types';
import type { PrismaService } from '../prisma/prisma.service';
import type { DocumentsService } from '../documents/documents.service';
import { DocVersionsService } from './doc-versions.service';

type Row = Record<string, unknown>;
type Model = { name: string; fields: FakeField[] };
type Datamodel = DmmfDatamodelLike & { models: Model[] };

/** Faux exécuteur : filtre relationnel `version`, agrégat, projection des relations de ligne. */
class VersionsDb extends InMemoryDb {
  override matches(model: string, row: Row, where: unknown): boolean {
    if (where && typeof where === 'object' && model === 'DocumentFile' && 'version' in where) {
      const { version, ...rest } = where as Row;
      const parent = this.rows('DocumentVersion').find((v) => v.documentVersionId === row.documentVersionId);
      return !!parent && super.matches('DocumentVersion', parent, version) && super.matches(model, row, rest);
    }
    return super.matches(model, row, where);
  }

  override execute(model: string, operation: string, args: Row): unknown {
    if (operation === 'aggregate') {
      const nums = this.rows(model)
        .filter((r) => this.matches(model, r, args.where))
        .map((r) => r.versionNumber as number);
      return { _max: { versionNumber: nums.length ? Math.max(...nums) : null } };
    }
    const wantsRows = model === 'DocumentVersion' && (args.include !== undefined || args.select !== undefined);
    const res = super.execute(model, operation, wantsRows ? { ...args, include: undefined, select: undefined } : args);
    if (!wantsRows || !res) return res;
    const shape = (v: Row): Row => ({
      createdAt: new Date('2026-02-01T00:00:00Z'),
      isValidated: false,
      ...v,
      files: this.rows('DocumentFile').filter((f) => f.documentVersionId === v.documentVersionId),
      gedInfo: this.rows('GedVersionInfo').find((g) => g.documentVersionId === v.documentVersionId) ?? null,
      createdByUser: null,
    });
    return Array.isArray(res) ? res.map((v) => shape(v as Row)) : shape(res as Row);
  }
}

const A = 2;
const B = 3;
const datamodel = Prisma.dmmf.datamodel as unknown as Datamodel;
const user = { userId: 1, username: 'u', isAdmin: true, userGroupId: 11, fullName: 'U' } as unknown as AuthUser;
const pdf = (s: string) => Buffer.from(`%PDF-${s}`);
const upload = (s: string) => {
  const buffer = pdf(s);
  return { originalname: 'n.pdf', mimetype: 'application/pdf', buffer, size: buffer.length };
};

describe('doc-versions : cloisonnement par tenant', () => {
  let archives: string;
  let db: VersionsDb;
  let service: DocVersionsService;
  let dataChange: jest.Mock;
  const inA = <T>(fn: () => Promise<T>) => runAsTenant(A, fn);
  const inB = <T>(fn: () => Promise<T>) => runAsTenant(B, fn);
  const put = (tenantId: number, id: number, buf: Buffer) => {
    mkdirSync(join(archives, String(tenantId)), { recursive: true });
    writeFileSync(join(archives, String(tenantId), `${id}.pdf`), buf);
  };

  beforeAll(() => {
    archives = mkdtempSync(join(process.env.TEMP ?? process.env.TMPDIR ?? '.', 'docver-tenant-'));
  });
  afterAll(() => rmSync(archives, { recursive: true, force: true }));

  beforeEach(() => {
    db = new VersionsDb(datamodel);
    const client = createFakeClient(db, datamodel) as unknown as Record<string, unknown>;
    client.$transaction = (fn: (c: unknown) => unknown) => fn(client);
    const prisma = client as unknown as PrismaService;
    const documents = {
      canAccess: async (id: number) => !!(await prisma.document.findUnique({ where: { documentId: id } })),
      getEffectivePermissionLevel: async (id: number) =>
        (await prisma.document.findUnique({ where: { documentId: id } })) ? 3 : null,
    } as unknown as DocumentsService;
    dataChange = jest.fn();
    const config = { getOrThrow: () => archives };
    service = new DocVersionsService(prisma, { dataChange } as never, config as never, documents);

    const add = (model: string, row: Row) => db.rows(model).push(row);
    const seedTenant = (t: number, docId: number, v1: number, v2: number, f1: number, f2: number) => {
      add('FileType', { fileTypeId: 5, tenantId: t });
      add('AppUserGroup', { userGroupId: 11, tenantId: t });
      add('Document', { documentId: docId, tenantId: t, isFrozen: false, documentState: 0 });
      add('DocumentVersion', { documentVersionId: v1, tenantId: t, documentId: docId, versionNumber: 1, isCurrent: false, isValidated: false, comment: null, createdAt: new Date('2026-01-01T00:00:00Z') });
      add('DocumentVersion', { documentVersionId: v2, tenantId: t, documentId: docId, versionNumber: 2, isCurrent: true, isValidated: false, comment: null, createdAt: new Date('2026-01-02T00:00:00Z') });
      add('DocumentFile', { fileId: f1, tenantId: t, documentVersionId: v1, fileTypeId: 5, originalName: 'v1.pdf', fileExtension: '.pdf', byteLength: 10n, pageCount: 1, sortOrder: 0, hash: null });
      add('DocumentFile', { fileId: f2, tenantId: t, documentVersionId: v2, fileTypeId: 5, originalName: 'v2.pdf', fileExtension: '.pdf', byteLength: 10n, pageCount: 1, sortOrder: 0, hash: null });
    };
    seedTenant(A, 10, 11, 12, 111, 112);
    seedTenant(B, 20, 21, 22, 211, 212);
    for (const t of [A, B]) rmSync(join(archives, String(t)), { recursive: true, force: true });
    put(A, 111, pdf('A1'));
    put(A, 112, pdf('A2'));
    put(B, 211, pdf('B1'));
    put(B, 212, pdf('B2'));
  });

  it('list : chaque tenant ne voit que ses versions, un document étranger est introuvable', async () => {
    expect((await inA(() => service.list(10, user))).map((r) => r.documentVersionId).sort()).toEqual([11, 12]);
    const foreign = await inA(() => service.list(20, user)).catch((e) => e);
    const unknown = await inA(() => service.list(999, user)).catch((e) => e);
    expect(foreign).toBeInstanceOf(NotFoundException);
    expect(foreign.message).toBe(unknown.message);
    expect(foreign.getStatus()).toBe(unknown.getStatus());
  });

  it('openFileContent : fichier ou version d\'un autre tenant introuvables, comme un inexistant', async () => {
    const own = await inA(() => service.openFileContent(10, 12, 112, user));
    expect(own).toBeDefined();
    await new Promise((r) => {
      const stream = own.getStream();
      stream.on('close', r).on('error', r);
      stream.resume();
    });
    const cases: Array<[number, number, number]> = [
      [20, 22, 212], // document, version et fichier de B
      [10, 12, 212], // fichier de B sous un document de A
      [10, 22, 112], // version de B
    ];
    const missing = await inA(() => service.openFileContent(10, 12, 9999, user)).catch((e) => e);
    for (const [d, v, f] of cases) {
      const err = await inA(() => service.openFileContent(d, v, f, user)).catch((e) => e);
      expect(err).toBeInstanceOf(NotFoundException);
      expect(err.getStatus()).toBe(404);
      if (d === 10) expect(err.message).toBe(missing.message);
    }
  });

  it('create : refusé sur un document de B ; la création pour A écrit sous <tenantId>/ et reste dans A', async () => {
    const before = db.rows('DocumentVersion').filter((v) => v.tenantId === B).length;
    const err = await inA(() => service.create(20, upload('X'), {}, user)).catch((e) => e);
    expect(err).toBeInstanceOf(NotFoundException);
    expect(db.rows('DocumentVersion').filter((v) => v.tenantId === B)).toHaveLength(before);
    expect(dataChange).not.toHaveBeenCalled();

    const row = await inA(() => service.create(10, upload('NOUVEAU'), {}, user));
    expect(row.versionNumber).toBe(3);
    const created = db.rows('DocumentFile').find((f) => f.documentVersionId === row.documentVersionId)!;
    expect(created.tenantId).toBe(A);
    const path = join(archives, String(A), `${created.fileId}.pdf`);
    expect(existsSync(path)).toBe(true);
    expect(readFileSync(path).toString()).toBe('%PDF-NOUVEAU');
    expect(existsSync(join(archives, String(B), `${created.fileId}.pdf`))).toBe(false);
    expect(existsSync(join(archives, `${created.fileId}.pdf`))).toBe(false);
  });

  it('numérotation par document et par tenant : même numéro dans deux tenants', async () => {
    const a = await inA(() => service.create(10, upload('A-3'), {}, user));
    const b = await inB(() => service.create(20, upload('B-3'), {}, user));
    expect(a.versionNumber).toBe(3);
    expect(b.versionNumber).toBe(3);
    const created = db.rows('DocumentVersion').filter((v) => v.versionNumber === 3);
    expect(created.map((v) => v.tenantId).sort()).toEqual([A, B]);
  });

  it('restore : version ou document de B introuvables pour A, rien d\'écrit', async () => {
    const files = db.rows('DocumentFile').length;
    const versions = db.rows('DocumentVersion').length;
    const e1 = await inA(() => service.restore(20, 21, {}, user)).catch((e) => e);
    const e2 = await inA(() => service.restore(10, 21, {}, user)).catch((e) => e);
    const e3 = await inA(() => service.restore(10, 9999, {}, user)).catch((e) => e);
    expect(e1).toBeInstanceOf(NotFoundException);
    expect(e2).toBeInstanceOf(NotFoundException);
    expect(e2.message).toBe(e3.message);
    expect(db.rows('DocumentFile')).toHaveLength(files);
    expect(db.rows('DocumentVersion')).toHaveLength(versions);
    expect(dataChange).not.toHaveBeenCalled();
  });

  it('restore : copie le binaire du coffre du tenant ; un binaire présent seulement chez B reste invisible', async () => {
    const row = await inA(() => service.restore(10, 11, {}, user));
    expect(row.versionNumber).toBe(3);
    const copy = db.rows('DocumentFile').find((f) => f.documentVersionId === row.documentVersionId)!;
    expect(copy.tenantId).toBe(A);
    expect(readFileSync(join(archives, String(A), `${copy.fileId}.pdf`)).toString()).toBe('%PDF-A1');

    // Le binaire de la version à restaurer manque chez A (il existe seulement chez B sous le même id) :
    rmSync(join(archives, String(A), '111.pdf'));
    put(B, 111, pdf('intrus'));
    const err = await inA(() => service.restore(10, 11, {}, user)).catch((e) => e);
    expect(err).toBeInstanceOf(ConflictException);
  });
});
