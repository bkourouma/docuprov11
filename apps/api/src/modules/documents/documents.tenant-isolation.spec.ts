// Cloisonnement par tenant du module `documents` : faux client en mémoire dont chaque appel passe
// par le VRAI crochet de l'extension (DMMF du client généré). Les relations imbriquées d'un
// `select`/`include` ne sont PAS filtrées, comme avec le client réel : le faux exécuteur ne filtre
// rien par tenant lui-même.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { NotFoundException, StreamableFile } from '@nestjs/common';
import { runAsTenant, Prisma, type DmmfDatamodelLike } from '@archivage/db';
import { loadOrCreateSealingKey, type SealingKey } from '@archivage/sealing';

import { createFakeClient, InMemoryDb } from '../../common/tenant/in-memory-prisma.fake';
import type { FakeField } from '../../common/tenant/tenant-dmmf.fake';
import type { AuthUser } from '../auth/auth.types';
import type { PrismaService } from '../prisma/prisma.service';
import { DocumentsController } from './documents.controller';
import { DocumentTabsService } from './document-tabs.service';
import { DocumentsService } from './documents.service';

type Row = Record<string, unknown>;
type Obj = Record<string, unknown>;
type Model = { name: string; fields: FakeField[] };
type Datamodel = DmmfDatamodelLike & { models: Model[] };

const isObj = (v: unknown): v is Obj =>
  v !== null && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Date);

/** Faux exécuteur : ajoute filtres de comparaison, filtres relationnels et projection récursive. */
class TestDb extends InMemoryDb {
  private readonly byName = new Map<string, Model>();

  constructor(private readonly dm: Datamodel) {
    super(dm);
    for (const m of dm.models) this.byName.set(m.name, m);
  }

  private fieldOf(model: string, name: string): FakeField | undefined {
    return this.byName.get(model)?.fields.find((f) => f.name === name);
  }

  /** Lignes liées par une relation (liste ou « un »), SANS filtre tenant (comme un `select` réel). */
  private related(model: string, row: Row, field: FakeField): Row[] {
    const from0 = (field.relationFromFields ?? [])[0];
    if (from0) {
      const to = (field.relationToFields ?? [])[0] as string;
      return this.rows(field.type).filter((t) => t[to] === row[from0]);
    }
    const back = this.byName
      .get(field.type)!
      .fields.find((f) => f.relationName === field.relationName && (f.relationFromFields ?? []).length > 0);
    if (!back) throw new Error(`relation inverse introuvable ${model}.${field.name}`);
    const bFrom = (back.relationFromFields ?? [])[0] as string;
    const bTo = (back.relationToFields ?? [])[0] as string;
    return this.rows(field.type).filter((c) => c[bFrom] === row[bTo]);
  }

  override matches(model: string, row: Row, where: unknown): boolean {
    if (!isObj(where)) return true;
    return Object.entries(where).every(([key, value]) => {
      if (key === 'AND' || key === 'OR' || key === 'NOT') return super.matches(model, row, { [key]: value });
      const field = this.fieldOf(model, key);
      if (field?.kind === 'object') {
        const kids = this.related(model, row, field);
        if (field.isList) {
          const sub = isObj(value) ? value.some : undefined;
          return sub === undefined ? true : kids.some((k) => this.matches(field.type, k, sub));
        }
        if (value === null) return kids.length === 0;
        return kids.length > 0 && this.matches(field.type, kids[0] as Row, value);
      }
      if (field?.kind === 'scalar' && isObj(value)) {
        const v = row[key];
        return Object.entries(value).every(([op, arg]) => {
          if (op === 'in') return (arg as unknown[]).includes(v);
          if (op === 'equals') {
            return value.mode === 'insensitive'
              ? String(v).toLowerCase() === String(arg).toLowerCase()
              : v === arg;
          }
          if (op === 'mode') return true;
          if (op === 'not') return arg === null ? v != null : v !== arg;
          if (op === 'gte') return v != null && (v as number) >= (arg as number);
          if (op === 'lte') return v != null && (v as number) <= (arg as number);
          if (op === 'notIn') return !(arg as unknown[]).includes(v);
          throw new Error(`filtre non pris en charge : ${op}`);
        });
      }
      return super.matches(model, row, { [key]: value });
    });
  }

  private project(model: string, row: Row, select: unknown): Row {
    if (!isObj(select)) return { ...row };
    const out: Row = { ...row };
    for (const [key, spec] of Object.entries(select)) {
      const field = this.fieldOf(model, key);
      if (!spec || field?.kind !== 'object') continue;
      const where = isObj(spec) ? spec.where : undefined;
      const sub = isObj(spec) ? (spec.select ?? spec.include) : undefined;
      const kids = this.related(model, row, field)
        .filter((k) => this.matches(field.type, k, where))
        .map((k) => this.project(field.type, k, sub));
      out[key] = field.isList ? kids : (kids[0] ?? null);
    }
    return out;
  }

  override execute(model: string, operation: string, args: Obj): unknown {
    const select = args.select ?? args.include;
    const res = super.execute(model, operation, { ...args, select: undefined, include: undefined });
    if (!select) return res;
    if (Array.isArray(res)) return res.map((r) => this.project(model, r as Row, select));
    return res ? this.project(model, res as Row, select) : res;
  }
}

const A = 1;
const B = 2;
const datamodel = Prisma.dmmf.datamodel as unknown as Datamodel;

const content = (s: string) => Buffer.from(s);
const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex');
const asAuth = (u: Partial<AuthUser>) => u as unknown as AuthUser;
const admin = (userId: number, userGroupId: number) => asAuth({ isAdmin: true, userId, userGroupId, username: `u${userId}` });
const plain = (userId: number, userGroupId: number) => asAuth({ isAdmin: false, userId, userGroupId, username: `u${userId}` });

describe('documents : cloisonnement par tenant', () => {
  let archives: string;
  let db: TestDb;
  let prisma: PrismaService;
  let documents: DocumentsService;
  let tabs: DocumentTabsService;
  let audit: { navigation: jest.Mock; dataChange: jest.Mock };
  let config: { getOrThrow: jest.Mock };
  let key: SealingKey;

  const fileA = content('contenu A');
  const fileB = content('contenu B');

  const put = (tenantId: number, id: number, buf: Buffer) => {
    const dir = join(archives, String(tenantId));
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, `${id}.pdf`), buf);
  };
  const inA = <T>(fn: () => Promise<T>) => runAsTenant(A, fn);

  beforeAll(async () => {
    archives = mkdtempSync(join(tmpdir(), 'docs-tenant-'));
    key = await loadOrCreateSealingKey(join(archives, 'sealing.key'), () => undefined);
  });
  afterAll(() => rmSync(archives, { recursive: true, force: true }));

  beforeEach(() => {
    db = new TestDb(datamodel);
    const client = createFakeClient(db, datamodel) as unknown as Record<string, unknown>;
    client.$transaction = (arg: unknown) =>
      typeof arg === 'function' ? (arg as (c: unknown) => unknown)(client) : Promise.all(arg as unknown[]);
    prisma = client as unknown as PrismaService;
    audit = { navigation: jest.fn(), dataChange: jest.fn() };
    config = { getOrThrow: jest.fn(() => archives) };
    documents = new DocumentsService(prisma, audit as never, config as never);
    tabs = new DocumentTabsService(prisma, documents, audit as never);

    const add = (model: string, row: Row) => db.rows(model).push(row);
    for (const lvl of [1, 2, 3, 4, 5]) add('PermissionLevel', { permissionLevelId: lvl, name: `N${lvl}` });
    // Tenant A
    add('DocumentType', { documentTypeId: 100, tenantId: A, label: 'Facture' });
    add('ClassificationPlan', { planId: 300, tenantId: A, label: 'Plan A' });
    add('Dossier', { dossierId: 600, tenantId: A, label: 'Dossier A' });
    add('FinalFate', { finalFateId: 70, tenantId: A });
    add('DestructionMode', { destructionModeId: 80, tenantId: A });
    add('AppGroup', { groupId: 50, tenantId: A, name: 'Profil A' });
    add('AppUser', { userId: 1, tenantId: A, username: 'a', isDisabled: false, isAdmin: false });
    add('AppUserGroup', { userGroupId: 500, tenantId: A, userId: 1, groupId: 50 });
    add('Confidentialite', { confidentialiteId: 40, tenantId: A, label: 'Interne', rank: 1, isActive: true });
    add('Document', { documentId: 10, tenantId: A, label: 'Doc A', cote: 'COTE-1', documentTypeId: 100, integrityOk: null, dateLastVerified: null, batchId: null, isFrozen: false });
    add('DocumentVersion', { documentVersionId: 11, tenantId: A, documentId: 10, isCurrent: true });
    add('DocumentFile', { fileId: 111, tenantId: A, documentVersionId: 11, fileExtension: '.pdf', originalName: 'a.pdf', hash: sha(fileA), sortOrder: 1 });
    // Tenant B
    add('DocumentType', { documentTypeId: 200, tenantId: B, label: 'Contrat' });
    add('ClassificationPlan', { planId: 400, tenantId: B, label: 'Plan B' });
    add('Dossier', { dossierId: 700, tenantId: B, label: 'Dossier B' });
    add('FinalFate', { finalFateId: 71, tenantId: B });
    add('DestructionMode', { destructionModeId: 81, tenantId: B });
    add('AppGroup', { groupId: 90, tenantId: B, name: 'Profil B' });
    add('AppUser', { userId: 2, tenantId: B, username: 'b', isDisabled: false, isAdmin: false });
    add('AppUserGroup', { userGroupId: 800, tenantId: B, userId: 2, groupId: 90 });
    add('Confidentialite', { confidentialiteId: 41, tenantId: B, label: 'Secret', rank: 3, isActive: true });
    add('Document', { documentId: 20, tenantId: B, label: 'Doc B', cote: 'COTE-1', documentTypeId: 200, integrityOk: false, dateLastVerified: new Date('2026-01-01'), batchId: null });
    add('DocumentVersion', { documentVersionId: 21, tenantId: B, documentId: 20, isCurrent: true });
    add('DocumentFile', { fileId: 211, tenantId: B, documentVersionId: 21, fileExtension: '.pdf', originalName: 'b.pdf', hash: sha(fileB), sortOrder: 1 });
    add('DocumentPermission', { documentPermissionId: 900, tenantId: B, documentId: 20, userGroupId: 800, groupId: null, permissionLevelId: 3 });
    add('DocumentSeal', { documentSealId: 950, tenantId: B, documentId: 20, algorithm: 'Ed25519', keyFingerprint: 'x', payload: 'p', signature: 's', sealedAt: new Date() });

    rmSync(join(archives, String(A)), { recursive: true, force: true });
    rmSync(join(archives, String(B)), { recursive: true, force: true });
    put(A, 111, fileA);
    put(B, 211, fileB);
  });

  const rowOf = (model: string, idField: string, id: number) => db.rows(model).find((r) => r[idField] === id);

  // ------------------------------------------------------------------ DocumentsService

  describe('DocumentsService', () => {
    it('canAccess : un document de l’autre tenant se comporte comme un inexistant', async () => {
      const cross = await inA(() => documents.canAccess(20, plain(1, 500)));
      const missing = await inA(() => documents.canAccess(999999, plain(1, 500)));
      expect(cross).toBe(false);
      expect(missing).toBe(false);
      expect(await inA(() => documents.canAccess(10, plain(1, 500)))).toBe(true);
    });

    it('getEffectivePermissionLevel : null hors tenant (non administrateur)', async () => {
      expect(await inA(() => documents.getEffectivePermissionLevel(20, plain(1, 500)))).toBeNull();
      expect(await inA(() => documents.getEffectivePermissionLevel(10, plain(1, 500)))).toBe(2);
    });

    it('getDetail : introuvable, même message, pour un document de l’autre tenant', async () => {
      const cross = await inA(() => documents.getDetail(20, admin(1, 500))).catch((e: unknown) => e);
      const missing = await inA(() => documents.getDetail(999999, admin(1, 500))).catch((e: unknown) => e);
      expect(cross).toBeInstanceOf(NotFoundException);
      expect((cross as Error).message).toBe((missing as Error).message);
      expect(audit.navigation).not.toHaveBeenCalled();
    });

    it('indexDocument : document de l’autre tenant refusé comme inexistant, rien écrit', async () => {
      const cross = await inA(() => documents.indexDocument(20, { label: 'Pirate' }, admin(1, 500))).catch((e: unknown) => e);
      const missing = await inA(() => documents.indexDocument(999999, { label: 'x' }, admin(1, 500))).catch((e: unknown) => e);
      expect(cross).toBeInstanceOf(NotFoundException);
      expect((cross as Error).message).toBe((missing as Error).message);
      expect(rowOf('Document', 'documentId', 20)?.label).toBe('Doc B');
    });

    it.each([
      ['documentTypeId', { documentTypeId: 200 }, { documentTypeId: 999999 }],
      ['planId', { planId: 400 }, { planId: 999999 }],
      ['dossierId', { dossierId: 700 }, { dossierId: 999999 }],
    ])('indexDocument : %s de l’autre tenant refusé comme introuvable', async (_n, cross, missing) => {
      const c = await inA(() => documents.indexDocument(10, cross, admin(1, 500))).catch((e: unknown) => e);
      const m = await inA(() => documents.indexDocument(10, missing, admin(1, 500))).catch((e: unknown) => e);
      expect(c).toBeInstanceOf(NotFoundException);
      expect((c as Error).message).toBe((m as Error).message);
      const doc = rowOf('Document', 'documentId', 10);
      expect(doc?.documentTypeId).toBe(100);
      expect(doc?.planId).toBeUndefined();
      expect(doc?.dossierId).toBeUndefined();
    });

    it('indexDocument : ids du tenant acceptés', async () => {
      await inA(() => documents.indexDocument(10, { planId: 300, dossierId: 600, label: 'Nouveau' }, admin(1, 500)));
      const doc = rowOf('Document', 'documentId', 10);
      expect(doc).toMatchObject({ planId: 300, dossierId: 600, label: 'Nouveau', tenantId: A });
    });

    it('deleteDocument : l’autre tenant est introuvable et reste intact (base et disque)', async () => {
      const err = await inA(() => documents.deleteDocument(20, admin(1, 500))).catch((e: unknown) => e);
      expect(err).toBeInstanceOf(NotFoundException);
      expect(rowOf('Document', 'documentId', 20)).toBeDefined();
      expect(existsSync(join(archives, String(B), '211.pdf'))).toBe(true);
    });

    it('deleteDocument : retire le binaire sous <tenantId>/ uniquement', async () => {
      put(B, 111, content('homonyme B'));
      await inA(() => documents.deleteDocument(10, admin(1, 500)));
      expect(rowOf('Document', 'documentId', 10)).toBeUndefined();
      expect(existsSync(join(archives, String(A), '111.pdf'))).toBe(false);
      expect(existsSync(join(archives, String(B), '111.pdf'))).toBe(true);
      expect(existsSync(join(archives, String(B), '211.pdf'))).toBe(true);
    });

    it('findDuplicateCotes : une cote utilisée par un autre tenant n’est pas un doublon', async () => {
      // « COTE-1 » existe dans A (doc 10) ET dans B (doc 20) : A voit son propre doublon, pas celui de B.
      db.rows('Document').find((r) => r.documentId === 10)!.cote = 'cote-a';
      expect(await inA(() => documents.findDuplicateCotes(['COTE-1']))).toEqual([]);
      expect(await inA(() => documents.findDuplicateCotes([' cote-a ']))).toEqual(['COTE-A']);
      expect(await runAsTenant(B, () => documents.findDuplicateCotes(['cote-1']))).toEqual(['COTE-1']);
    });

    it('getFileForDownload : fichier de l’autre tenant = même réponse qu’un fichier inexistant', async () => {
      const own = await inA(() => documents.getFileForDownload(10, 111, admin(1, 500)));
      expect(own.fileId).toBe(111);
      const crossFile = await inA(() => documents.getFileForDownload(10, 211, admin(1, 500))).catch((e: unknown) => e);
      const missingFile = await inA(() => documents.getFileForDownload(10, 999999, admin(1, 500))).catch((e: unknown) => e);
      expect(crossFile).toBeInstanceOf(NotFoundException);
      expect((crossFile as Error).message).toBe((missingFile as Error).message);
      // Document de l'autre tenant + son propre fichier : même réponse.
      const crossDoc = await inA(() => documents.getFileForDownload(20, 211, admin(1, 500))).catch((e: unknown) => e);
      expect(crossDoc).toBeInstanceOf(NotFoundException);
      expect((crossDoc as Error).message).toBe((missingFile as Error).message);
    });
  });

  // ------------------------------------------------------------------ Contrôleur (fichiers)

  describe('DocumentsController : coffre de fichiers', () => {
    const controller = () =>
      new DocumentsController({} as never, documents, tabs, {} as never, config as never);

    it('téléchargement : binaire lu sous ARCHIVES/<tenantId>/ ; fichier de l’autre tenant = 404', async () => {
      const ok = await inA(() => controller().content(10, 111, admin(1, 500)));
      expect(ok).toBeInstanceOf(StreamableFile);
      const chunks: Buffer[] = [];
      for await (const c of ok.getStream()) chunks.push(c as Buffer);
      expect(Buffer.concat(chunks).toString()).toBe('contenu A');

      const cross = await inA(() => controller().content(10, 211, admin(1, 500))).catch((e: unknown) => e);
      const missing = await inA(() => controller().content(10, 999999, admin(1, 500))).catch((e: unknown) => e);
      expect(cross).toBeInstanceOf(NotFoundException);
      expect((cross as Error).message).toBe((missing as Error).message);
      const crossDoc = await inA(() => controller().content(20, 211, admin(1, 500))).catch((e: unknown) => e);
      expect(crossDoc).toBeInstanceOf(NotFoundException);
    });

    it('fichier présent uniquement dans le dossier d’un autre tenant : introuvable sur le coffre', async () => {
      rmSync(join(archives, String(A), '111.pdf'));
      put(B, 111, content('homonyme B'));
      const err = await inA(() => controller().content(10, 111, admin(1, 500))).catch((e: unknown) => e);
      expect(err).toBeInstanceOf(NotFoundException);
    });

    it('le contrôleur ne lit jamais hors du contexte tenant', async () => {
      await expect(controller().content(10, 111, admin(1, 500))).rejects.toBeDefined();
    });

    it('sweepIntegrity : reçoit le coffre du tenant courant', async () => {
      const paths: string[] = [];
      jest.spyOn(tabs, 'sweepIntegrity').mockImplementation(async (store) => {
        paths.push(store.path(5, '.pdf'));
        return { traites: 0, conformes: 0, nonConformes: 0, empreintesPosees: 0, echecs: [], restants: 0 };
      });
      await inA(() => controller().sweepIntegrity(admin(1, 500), { limit: 10 }));
      await runAsTenant(B, () => controller().sweepIntegrity(admin(2, 800), { limit: 10 }));
      expect(paths).toEqual([join(resolve(archives), '1', '5.pdf'), join(resolve(archives), '2', '5.pdf')]);
    });
  });

  // ------------------------------------------------------------------ DocumentTabsService

  describe('DocumentTabsService : lectures et écritures sur un document de l’autre tenant', () => {
    const calls: Array<[string, (id: number) => Promise<unknown>]> = [
      ['getLifeCycle', (id) => tabs.getLifeCycle(id)],
      ['listPermissions', (id) => tabs.listPermissions(id)],
      ['getConfidentialite', (id) => tabs.getConfidentialite(id)],
      ['listLendings', (id) => tabs.listLendings(id)],
      ['getIntegrity', (id) => tabs.getIntegrity(id)],
      ['getScanningSettings', (id) => tabs.getScanningSettings(id)],
      ['listHistory', (id) => tabs.listHistory(id)],
      ['verifySeal', (id) => tabs.verifySeal(id, key)],
      ['sealDocument', (id) => tabs.sealDocument(id, key, admin(1, 500))],
      ['verifyIntegrity', (id) => tabs.verifyIntegrity(id, { exists: jest.fn(), read: jest.fn() } as never, admin(1, 500))],
      [
        'saveLifeCycle',
        (id) =>
          tabs.saveLifeCycle(id, { usefulnessLifespan: '2030-01-01', complianceLifespan: '2031-01-01' }, admin(1, 500)),
      ],
      ['grantPermission', (id) => tabs.grantPermission(id, { userGroupId: 500, permissionLevelId: 3 }, admin(1, 500))],
      ['setConfidentialite', (id) => tabs.setConfidentialite(id, null, admin(1, 500))],
    ];

    it.each(calls)('%s : même NotFound qu’un identifiant inexistant', async (_name, call) => {
      const cross = await inA(() => call(20)).catch((e: unknown) => e);
      const missing = await inA(() => call(999999)).catch((e: unknown) => e);
      expect(cross).toBeInstanceOf(NotFoundException);
      expect((cross as Error).message).toBe((missing as Error).message);
      // Rien n'a été écrit sur le document de B.
      expect(rowOf('Document', 'documentId', 20)).toMatchObject({ integrityOk: false, label: 'Doc B' });
      expect(db.rows('DocumentLifeCycle')).toHaveLength(0);
      expect(db.rows('DocumentPermission')).toHaveLength(1);
      expect(db.rows('DocumentSeal')).toHaveLength(1);
    });

    it('saveLifeCycle : sort final / mode de destruction de l’autre tenant = introuvable', async () => {
      const base = { usefulnessLifespan: '2030-01-01', complianceLifespan: '2031-01-01' };
      const crossFate = await inA(() => tabs.saveLifeCycle(10, { ...base, finalFateId: 71 }, admin(1, 500))).catch((e: unknown) => e);
      const missingFate = await inA(() => tabs.saveLifeCycle(10, { ...base, finalFateId: 999999 }, admin(1, 500))).catch((e: unknown) => e);
      expect(crossFate).toBeInstanceOf(NotFoundException);
      expect((crossFate as Error).message).toBe((missingFate as Error).message);
      const crossMode = await inA(() => tabs.saveLifeCycle(10, { ...base, destructionModeId: 81 }, admin(1, 500))).catch((e: unknown) => e);
      expect(crossMode).toBeInstanceOf(NotFoundException);
      expect(db.rows('DocumentLifeCycle')).toHaveLength(0);

      await inA(() => tabs.saveLifeCycle(10, { ...base, finalFateId: 70, destructionModeId: 80 }, admin(1, 500)));
      expect(db.rows('DocumentLifeCycle')).toHaveLength(1);
      expect(db.rows('DocumentLifeCycle')[0]).toMatchObject({ tenantId: A, documentId: 10 });
    });

    it('listPermissions : ne renvoie jamais les droits de l’autre tenant', async () => {
      expect(await inA(() => tabs.listPermissions(10))).toEqual([]);
    });

    it('grantPermission : acteur ou profil de l’autre tenant = introuvable, comme un inexistant', async () => {
      const crossUser = await inA(() => tabs.grantPermission(10, { userGroupId: 800, permissionLevelId: 3 }, admin(1, 500))).catch((e: unknown) => e);
      const missingUser = await inA(() => tabs.grantPermission(10, { userGroupId: 999999, permissionLevelId: 3 }, admin(1, 500))).catch((e: unknown) => e);
      expect((crossUser as Error).message).toBe((missingUser as Error).message);
      const crossGroup = await inA(() => tabs.grantPermission(10, { groupId: 90, permissionLevelId: 3 }, admin(1, 500))).catch((e: unknown) => e);
      const missingGroup = await inA(() => tabs.grantPermission(10, { groupId: 999999, permissionLevelId: 3 }, admin(1, 500))).catch((e: unknown) => e);
      expect((crossGroup as Error).message).toBe((missingGroup as Error).message);
      expect(db.rows('DocumentPermission')).toHaveLength(1);

      await inA(() => tabs.grantPermission(10, { userGroupId: 500, permissionLevelId: 3 }, admin(1, 500)));
      await inA(() => tabs.grantPermission(10, { groupId: 50, permissionLevelId: 3 }, admin(1, 500)));
      const mine = db.rows('DocumentPermission').filter((r) => r.documentId === 10);
      expect(mine).toHaveLength(2);
      expect(mine.every((r) => r.tenantId === A)).toBe(true);
    });

    it('revokePermission : un droit de l’autre tenant n’est ni supprimé ni distinguable d’un inexistant', async () => {
      const cross = await inA(() => tabs.revokePermission(20, 900)).catch((e: unknown) => e);
      const crossViaOwnDoc = await inA(() => tabs.revokePermission(10, 900)).catch((e: unknown) => e);
      const missing = await inA(() => tabs.revokePermission(10, 999999)).catch((e: unknown) => e);
      for (const e of [cross, crossViaOwnDoc]) {
        expect(e).toBeInstanceOf(NotFoundException);
        expect((e as Error).message).toBe((missing as Error).message);
      }
      expect(rowOf('DocumentPermission', 'documentPermissionId', 900)).toBeDefined();
    });

    it('setConfidentialite : niveau de l’autre tenant refusé, comme un inexistant', async () => {
      const cross = await inA(() => tabs.setConfidentialite(10, 41, admin(1, 500))).catch((e: unknown) => e);
      const missing = await inA(() => tabs.setConfidentialite(10, 999999, admin(1, 500))).catch((e: unknown) => e);
      expect((cross as Error).message).toBe((missing as Error).message);
      expect(rowOf('Document', 'documentId', 10)?.confidentialiteId).toBeUndefined();
    });

    it('getConfidentialite : n’énumère que les utilisateurs du tenant', async () => {
      const res = await inA(() => tabs.getConfidentialite(10));
      const labels = [...res.habilites, ...res.nonHabilites].map((u) => u.userId);
      expect(labels).toEqual([1]);
    });
  });

  describe('DocumentTabsService : intégrité', () => {
    it('couverture, non-conformes et balayage ne portent que sur le tenant courant', async () => {
      const cov = await inA(() => tabs.integrityCoverage());
      expect(cov).toMatchObject({ documents: 1, fichiers: 1, scelles: 0, nonConformes: 0 });
      expect(await inA(() => tabs.listNonCompliant())).toEqual([]);
      expect((await runAsTenant(B, () => tabs.listNonCompliant())).map((d) => d.documentId)).toEqual([20]);

      const exists = jest.fn(async () => false);
      const store = { exists, read: jest.fn() } as never;
      const res = await inA(() => tabs.sweepIntegrity(store, admin(1, 500), 50));
      expect(res.traites).toBe(1);
      expect(exists).toHaveBeenCalledTimes(1);
      expect(exists).toHaveBeenCalledWith(111, '.pdf');
      expect(rowOf('Document', 'documentId', 20)).toMatchObject({ integrityOk: false });
    });

    it('verifyIntegrity : relit le binaire sous <tenantId>/ ; un homonyme de l’autre tenant ne compte pas', async () => {
      const { tenantFileStore } = await import('../archives/tenant-file-store');
      const ok = await inA(() => tabs.verifyIntegrity(10, tenantFileStore(config as never), admin(1, 500)));
      expect(ok.integrityOk).toBe(true);
      expect(ok.files[0]?.status).toBe('ok');

      rmSync(join(archives, String(A), '111.pdf'));
      put(B, 111, fileA);
      const ko = await inA(() => tabs.verifyIntegrity(10, tenantFileStore(config as never), admin(1, 500)));
      expect(ko.integrityOk).toBe(false);
      expect(ko.files[0]?.status).toBe('missing');
    });
  });

  describe('DocumentTabsService : cachets', () => {
    it('sealDocument / verifySeal : cachet écrit et lu dans le tenant', async () => {
      const res = await inA(() => tabs.sealDocument(10, key, admin(1, 500)));
      expect(res.algorithm).toBe('Ed25519');
      const seals = db.rows('DocumentSeal');
      expect(seals.filter((s) => s.documentId === 10)).toHaveLength(1);
      expect(seals.find((s) => s.documentId === 10)?.tenantId).toBe(A);

      const status = await inA(() => tabs.verifySeal(10, key));
      expect(status).toMatchObject({ sealed: true, signatureValid: true, contentMatches: true });
      // Le cachet de l'autre tenant n'est jamais lu depuis A.
      const cross = await inA(() => tabs.verifySeal(20, key)).catch((e: unknown) => e);
      expect(cross).toBeInstanceOf(NotFoundException);
    });

    it('sealIfNeeded : document de l’autre tenant ignoré, aucun cachet créé', async () => {
      db.rows('DocumentSeal').length = 0;
      expect(await inA(() => tabs.sealIfNeeded(20, key, admin(1, 500)))).toBe(false);
      expect(db.rows('DocumentSeal')).toHaveLength(0);
    });

    it('sealFonds : ne scelle que les documents du tenant courant', async () => {
      db.rows('DocumentSeal').length = 0;
      const res = await inA(() => tabs.sealFonds(key, admin(1, 500), 50));
      expect(res.examines).toBe(1);
      expect(res.scelles).toBe(1);
      expect(db.rows('DocumentSeal').map((s) => s.documentId)).toEqual([10]);
      expect(readFileSync(join(archives, String(B), '211.pdf')).toString()).toBe('contenu B');
    });
  });
});
