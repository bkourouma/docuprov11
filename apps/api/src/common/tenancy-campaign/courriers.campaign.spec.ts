// Campagne d'étanchéité — module `courriers` : courriers, pièces scannées (dépôt par jeton et par clé
// d'agent), destinataires et imputations, documents liés, référentiels, organigramme, recherche,
// tableau de bord, numérotation NReference indépendante par tenant.
// Dépendances externes : file de l'IA (doublure), messagerie (non sollicitée : aucun SMTP configuré).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CourriersModule } from '../../modules/courriers/courriers.module';
import { MailsService } from '../../modules/courriers/mails.service';
import { MailScannedDocumentsService } from '../../modules/courriers/mail-scanned.service';
import { MailDocumentsService } from '../../modules/courriers/mail-documents.service';
import { MailInputationsService } from '../../modules/courriers/mail-inputations.service';
import { MailSearchService } from '../../modules/courriers/mail-search.service';
import { MailReferentialsService } from '../../modules/courriers/mail-referentials.service';
import { OrganigrammeService } from '../../modules/courriers/organigramme.service';
import { DashboardService } from '../../modules/courriers/dashboard.service';
import { ensureSystemInputationTypes } from '../../modules/courriers/system-inputation-types';
import { GED_AI_QUEUE_TOKEN } from '../../modules/ai/ai-queue.provider';
import {
  type Scenario,
  type TenantWorld,
  binaryParser,
  describeCampaign,
  expectIndistinguishable,
  expectIndistinguishableHttp,
  expectNoLeak,
  responseBody,
} from './harness/index.fake';
import { createQueueDouble, createScanAgentKey, listDir } from './helpers-c.fake';

const aiQueue = createQueueDouble(GED_AI_QUEUE_TOKEN, 'ged-ai');
const PDF = (marker: string) => Buffer.from(`%PDF-1.4 ${marker}`);
const scan = (name: string, marker: string) => ({ originalname: name, buffer: PDF(marker), size: PDF(marker).length });

interface MailSeed {
  natureId: number;
  objetId: number;
  departTypeId: number;
  confId: number;
  entityId: number;
  entityTypeId: number;
  organigrammeId: number;
  arriveeId: number;
  departId: number;
  archivedId: number;
  inputationId: number;
  inputationTypeId: number;
  scanId: number;
  scanPath: string;
}

const seeds = new Map<number, MailSeed>();

/**
 * Le champ `userId` d'une imputation désigne un acteur (`userGroupId`) et non un compte (`userId`) : on le
 * renomme avant la recherche de fuites, sinon deux suites d'identifiants distinctes qui se recoupent par
 * hasard (séquences de bases de données différentes) donneraient une fausse alerte.
 */
function scrubActorFields(value: unknown, inInputation = false): unknown {
  if (Array.isArray(value)) return value.map((v) => scrubActorFields(v, inInputation));
  if (value === null || typeof value !== 'object' || value instanceof Date || Buffer.isBuffer(value)) return value;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    const key = inInputation && k === 'userId' ? 'actorUserGroupId' : k;
    out[key] = scrubActorFields(v, inInputation || k === 'inputations');
  }
  return out;
}
const noLeak = (s: Scenario, value: unknown, other: TenantWorld, where?: string): void => s.noLeak(scrubActorFields(value), other, where);

describeCampaign({ module: 'courriers', title: 'courriers', modules: [CourriersModule], overrides: [{ provide: GED_AI_QUEUE_TOKEN, useValue: aiQueue.queue }] }, (c) => {
  const seed = async (s: Scenario, t: TenantWorld): Promise<MailSeed> => {
    const hit = seeds.get(t.tenantId);
    if (hit) return hit;
    const prisma = s.capp.prisma;
    const created = await s.asTenant(t, async () => {
      await ensureSystemInputationTypes(prisma);
      const nature = await prisma.mailNature.create({ data: { label: 'Lettre' } });
      const objet = await prisma.mailObjet.create({ data: { label: 'Demande' } });
      const depart = await prisma.mailDepartType.create({ data: { label: 'Réponse' } });
      const conf = await prisma.mailConfidentialite.create({ data: { label: 'Normale' } });
      const etype = await prisma.externalEntityType.create({ data: { label: 'Collectivité' } });
      const entity = await prisma.externalEntity.create({ data: { label: 'Mairie', email: `m-${t.key.toLowerCase()}@x.test` } });
      const org = await prisma.organigramme.create({ data: { label: 'Direction', depth: 0, path: '/' } });
      await prisma.organigramme.update({ where: { organigrammeId: org.organigrammeId }, data: { path: `/${org.organigrammeId}/` } });
      const type = await prisma.mailInputationType.create({ data: { label: 'Pour action' } });
      const common = { title: `Courrier ${t.searchTerm}`, date: new Date('2026-02-01'), externalEntityId: entity.externalEntityId, mailNatureId: nature.mailNatureId, createdBy: t.users.admin.userGroupId };
      const arrivee = await prisma.mail.create({ data: { ...common, mailType: 0, status: 1, nReference: '0001', destinataireRoleId: t.role.roleId, reference: 'REF-1', dateEnregistrementCourrier: new Date('2026-02-02') } });
      const dep = await prisma.mail.create({ data: { ...common, mailType: 1, status: 3, nReference: '0001', mailDepartTypeId: depart.mailDepartTypeId, destinataireExpediteur: t.users.admin.userGroupId, reference: 'REF-2' } });
      const archived = await prisma.mail.create({ data: { ...common, mailType: 0, status: 3, nReference: '0002', destinataireRoleId: t.role.roleId, dateTraited: new Date('2026-03-01'), reference: 'REF-3' } });
      const inp = await prisma.mailInputation.create({ data: { mailId: arrivee.mailId, userId: t.users.member.userGroupId, mailInputationTypeId: type.mailInputationTypeId, createdBy: t.users.admin.userGroupId } });
      return { etype, nature, objet, depart, conf, entity, org, type, arrivee, dep, archived, inp };
    });
    // Un scan réel, déposé par le service dans le dossier du tenant.
    const scanned = await s.asTenant(t, () =>
      s.get(MailScannedDocumentsService).upload(scan(`scan-${t.key}.pdf`, t.marker), 'poste', t.users.admin.auth),
    );
    const row = await s.asTenant(t, () => prisma.mailScannedDocument.findUniqueOrThrow({ where: { mailScannedDocumentId: scanned.mailScannedDocumentId } }));
    const out: MailSeed = {
      natureId: created.nature.mailNatureId,
      objetId: created.objet.mailObjetId,
      departTypeId: created.depart.mailDepartTypeId,
      confId: created.conf.mailConfidentialiteId,
      entityId: created.entity.externalEntityId,
      entityTypeId: created.etype.externalEntityTypeId,
      organigrammeId: created.org.organigrammeId,
      arriveeId: created.arrivee.mailId,
      departId: created.dep.mailId,
      archivedId: created.archived.mailId,
      inputationId: created.inp.mailInputationId,
      inputationTypeId: created.type.mailInputationTypeId,
      scanId: scanned.mailScannedDocumentId,
      scanPath: row.filePath ?? '',
    };
    seeds.set(t.tenantId, out);
    return out;
  };
  const both = async (s: Scenario) => ({ a: await seed(s, s.world.A), b: await seed(s, s.world.B) });
  const sd = (s: Scenario, t: TenantWorld): MailSeed => seeds.get(t.tenantId) as MailSeed;
  const ids = (s: Scenario) => [s.world.A, s.world.B].flatMap((t) => [sd(s, t).arriveeId, sd(s, t).departId, sd(s, t).archivedId]);

  // ── Lecture ───────────────────────────────────────────────────────────────────────────────
  c.scenario('lecture', 'détail d’un courrier et chaîne d’imputations', async (s) => {
    await both(s);
    const mails = s.get(MailsService);
    await s.bothWays(async ({ self, other }) => {
      const mine = sd(s, self);
      const got = await s.asTenant(self, () => mails.getById(mine.arriveeId, self.users.admin.auth));
      noLeak(s, got, other, 'détail du courrier');
      s.check();
      expect(got.inputations).toHaveLength(1);
      await expectIndistinguishable((id) => s.asTenant(self, () => mails.getById(id, self.users.admin.auth)), sd(s, other).arriveeId);
      await expectIndistinguishable((id) => s.asTenant(self, () => mails.listByExternalEntity(id)), sd(s, other).entityId, { status: 'ok' });
    });
  });

  c.scenario('lecture', 'détail HTTP, listes de travail et aperçu des numéros', async (s) => {
    await both(s);
    await s.bothWays(async ({ self, other }) => {
      const token = s.token(self);
      const mine = sd(s, self);
      const one = await s.http.get(`/courriers/${mine.arriveeId}`, token).expect(200);
      noLeak(s, one.body, other, 'détail HTTP');
      await expectIndistinguishableHttp((id) => s.http.get(`/courriers/${id}`, token), sd(s, other).arriveeId);
      for (const path of ['suivi', 'depart', 'decharges-en-attente', 'controle', 'parapheur', 'validation-direction', 'badges', 'actors', 'destinataire-roles']) {
        const res = await s.http.get(`/courriers/${path}`, token).expect(200);
        noLeak(s, res.body, other, `liste ${path}`);
      }
      const next = await s.http.get('/courriers/next-reference/arrivee', token).expect(200);
      noLeak(s, next.body, other, 'numéro suivant');
    });
  }, 'http');

  c.scenario('liste', 'listes de travail du service : aucune ligne de l’autre tenant', async (s) => {
    await both(s);
    const mails = s.get(MailsService);
    await s.bothWays(async ({ self, other }) => {
      const admin = self.users.admin.auth;
      const lists = [
        await s.asTenant(self, () => mails.listSuivi(admin)),
        await s.asTenant(self, () => mails.listControle(admin)),
        await s.asTenant(self, () => mails.listParapheur(admin)),
        await s.asTenant(self, () => mails.listValidationDirection()),
        await s.asTenant(self, () => mails.listDepart()),
        await s.asTenant(self, () => mails.listDechargesEnAttente()),
        await s.asTenant(self, () => mails.listActors()),
        await s.asTenant(self, () => mails.listDestinataireRoles()),
        await s.asTenant(self, () => mails.badgeCounts(admin)),
      ];
      for (const l of lists) noLeak(s, l, other, 'liste de travail');
      const own = await s.asTenant(self, () => mails.listDepart());
      s.check();
      expect((own.rows as Array<{ mailId: number }>).map((r) => r.mailId)).toContain(sd(s, self).departId);
    });
  });

  // ── Numérotation ──────────────────────────────────────────────────────────────────────────
  c.scenario('ecriture', 'numérotation NReference indépendante par tenant (arrivée et départ)', async (s) => {
    await both(s);
    const mails = s.get(MailsService);
    // Les deux tenants portent déjà le numéro 0001 et 0002 : chacun reprend sa propre suite.
    const { A, B } = s.world;
    const beforeA = await s.asTenant(A, () => mails.previewNextArriveeReference());
    await s.asTenant(B, () => mails.createArrivee({ title: 'Extra B', date: new Date(), destinataireRoleId: B.role.roleId }, B.users.admin.auth));
    await s.asTenant(B, () => mails.createArrivee({ title: 'Extra B2', date: new Date(), destinataireRoleId: B.role.roleId }, B.users.admin.auth));
    const afterA = await s.asTenant(A, () => mails.previewNextArriveeReference());
    s.check();
    expect(afterA).toBe(beforeA);
    const a1 = await s.asTenant(A, () => mails.createArrivee({ title: 'Nouvel A', date: new Date(), destinataireRoleId: A.role.roleId }, A.users.admin.auth));
    const bPrev = await s.asTenant(B, () => mails.previewNextArriveeReference());
    s.check(2);
    expect(a1.nReference).toBe(beforeA);
    expect(bPrev).not.toBe(a1.nReference);
    // Départ : numérotation par type, par tenant.
    const dA = await s.asTenant(A, () => mails.createDepart({ title: 'Dép A', date: new Date(), mailDepartTypeId: sd(s, A).departTypeId }, A.users.admin.auth));
    const dB = await s.asTenant(B, () => mails.createDepart({ title: 'Dép B', date: new Date(), mailDepartTypeId: sd(s, B).departTypeId }, B.users.admin.auth));
    s.check();
    expect(dA.nReference).toBe(dB.nReference);
    noLeak(s, dA, B);
    noLeak(s, dB, A);
  });

  c.scenario('ecriture', 'enregistrement : références d’un autre tenant refusées', async (s) => {
    await both(s);
    const mails = s.get(MailsService);
    await s.bothWays(async ({ self, other }) => {
      const base = { title: 'Réf croisée', date: new Date(), destinataireRoleId: self.role.roleId };
      const o = sd(s, other);
      const user = self.users.admin.auth;
      const refs: Array<[(id: number) => Record<string, unknown>, number]> = [
        [(id) => ({ mailNatureId: id }), o.natureId],
        [(id) => ({ confidentialiteId: id }), o.confId],
        [(id) => ({ externalEntityId: id }), o.entityId],
        [(id) => ({ mailObjetId: id }), o.objetId],
        [(id) => ({ documentId: id }), other.docs.alpha.documentId],
        [(id) => ({ scannedDocumentId: id }), o.scanId],
        [(id) => ({ enCopieUserGroupIds: [id] }), other.users.member.userGroupId],
      ];
      for (const [build, foreign] of refs) {
        await expectIndistinguishable((id) => s.asTenant(self, () => mails.createArrivee({ ...base, ...build(id) }, user)), foreign, { status: 400 });
      }
      // rôle destinataire d'un autre tenant
      await expectIndistinguishable((id) => s.asTenant(self, () => mails.createArrivee({ ...base, destinataireRoleId: id }, user)), other.role.roleId, { status: 400 });
      // départ : type, parent, correspondant d'un autre tenant
      const dbase = { title: 'Dép croisé', date: new Date() };
      await expectIndistinguishable((id) => s.asTenant(self, () => mails.createDepart({ ...dbase, mailDepartTypeId: id }, user)), o.departTypeId, { status: 400 });
      await expectIndistinguishable((id) => s.asTenant(self, () => mails.createDepart({ ...dbase, parentMailId: id }, user)), o.arriveeId, { status: 400 });
      await expectIndistinguishable((id) => s.asTenant(self, () => mails.createDepart({ ...dbase, externalEntityId: id }, user)), o.entityId, { status: 400 });
      const stray = await s.asTenant(self, () => s.capp.prisma.mail.count({ where: { title: { in: ['Réf croisée', 'Dép croisé'] } } }));
      s.check();
      expect(stray).toBe(0);
    });
  });

  c.scenario('ecriture', 'enregistrement HTTP d’un courrier', async (s) => {
    await both(s);
    await s.bothWays(async ({ self, other }) => {
      const token = s.token(self);
      const ok = await s.http.post('/courriers/arrivee', token).send({ title: `Reçu ${self.key}`, date: '2026-05-01', destinataireRoleId: self.role.roleId, externalEntityId: sd(s, self).entityId }).expect(201);
      noLeak(s, ok.body, other, 'enregistrement');
      const bad = await s.http.post('/courriers/arrivee', token).send({ title: 'X', date: '2026-05-01', destinataireRoleId: self.role.roleId, externalEntityId: sd(s, other).entityId });
      const missing = await s.http.post('/courriers/arrivee', token).send({ title: 'X', date: '2026-05-01', destinataireRoleId: self.role.roleId, externalEntityId: 2_000_000_000 });
      s.check(2);
      expect(bad.status).toBe(400);
      expect(responseBody(bad)).toEqual(responseBody(missing));
    });
  }, 'http');

  c.scenario('ecriture', 'transitions d’un courrier d’un autre tenant', async (s) => {
    await both(s);
    const mails = s.get(MailsService);
    await s.bothWays(async ({ self, other }) => {
      const user = self.users.admin.auth;
      const o = sd(s, other);
      const calls: Array<(id: number) => Promise<unknown>> = [
        (id) => s.asTenant(self, () => mails.valider(id, user)),
        (id) => s.asTenant(self, () => mails.dechargeCourrier(id, user)),
        (id) => s.asTenant(self, () => mails.enregistrementReponse(id, user)),
        (id) => s.asTenant(self, () => mails.validationDG(id, user)),
        (id) => s.asTenant(self, () => mails.archiver(id, user)),
        (id) => s.asTenant(self, () => mails.softDelete(id, user)),
        (id) => s.asTenant(self, () => mails.integrateDecharge(id, { documentId: self.docs.alpha.documentId }, user)),
      ];
      for (const call of calls) await expectIndistinguishable(call, o.arriveeId);
      const dir = await s.asTenant(self, () => mails.validationDirection([o.arriveeId, 2_000_000_000], user).catch((e: unknown) => e));
      const intact = await s.asTenant(other, () => s.capp.prisma.mail.findUniqueOrThrow({ where: { mailId: o.arriveeId } }));
      s.check(3);
      expect(intact.isDeleted).toBe(false);
      expect(intact.valider).toBe(false);
      expect(intact.dateTraited).toBeNull();
      expectNoLeak(dir, other.forbidden, 'validation en lot');
      const updated = (dir as { updated?: number }).updated ?? 0;
      expect(updated).toBe(0);
    });
  });

  c.scenario('suppression', 'suppression HTTP d’un courrier : l’autre tenant refusé, le sien effectif', async (s) => {
    await both(s);
    await s.bothWays(async ({ self, other }) => {
      const token = s.token(self);
      await expectIndistinguishableHttp((id) => s.http.delete(`/courriers/${id}`, token), sd(s, other).archivedId);
      const intact = await s.asTenant(other, () => s.capp.prisma.mail.findUniqueOrThrow({ where: { mailId: sd(s, other).archivedId } }));
      s.check();
      expect(intact.isDeleted).toBe(false);
    });
    const { A, B } = s.world;
    for (const [self, other] of [[A, B], [B, A]] as const) {
      const deletedBefore = await s.asTenant(other, () => s.capp.prisma.mail.count({ where: { isDeleted: true } }));
      const extra = await s.asTenant(self, () => s.capp.prisma.mail.create({ data: { title: 'À supprimer', date: new Date(), mailType: 0, status: 1, destinataireRoleId: self.role.roleId } }));
      await s.http.delete(`/courriers/${extra.mailId}`, s.token(self)).expect(200);
      const gone = await s.asTenant(self, () => s.capp.prisma.mail.findUniqueOrThrow({ where: { mailId: extra.mailId } }));
      const deletedAfter = await s.asTenant(other, () => s.capp.prisma.mail.count({ where: { isDeleted: true } }));
      s.check(2);
      expect(gone.isDeleted).toBe(true);
      expect(deletedAfter).toBe(deletedBefore);
    }
  }, 'http');

  // ── Recherche ─────────────────────────────────────────────────────────────────────────────
  c.scenario('recherche', 'recherche plein texte et filtres sur les courriers archivés', async (s) => {
    await both(s);
    const search = s.get(MailSearchService);
    await s.bothWays(async ({ self, other }) => {
      const mine = await s.asTenant(self, () => search.search({ fullText: self.searchTerm }));
      noLeak(s, mine, other, 'recherche plein texte');
      s.check();
      expect(mine.rows.map((r) => r.mailId)).toEqual([sd(s, self).archivedId]);
      const theirs = await s.asTenant(self, () => search.search({ fullText: other.searchTerm }));
      s.check();
      expect(theirs.total).toBe(0);
      const all = await s.asTenant(self, () => search.search({ fullText: '%' }));
      noLeak(s, all, other, 'recherche joker');
      for (const key of ['externalEntityId', 'mailNatureId', 'mailObjetId'] as const) {
        const foreignId = { externalEntityId: sd(s, other).entityId, mailNatureId: sd(s, other).natureId, mailObjetId: sd(s, other).objetId }[key];
        const foreign = await s.asTenant(self, () => search.search({ [key]: foreignId } as never));
        const missing = await s.asTenant(self, () => search.search({ [key]: 2_000_000_000 } as never));
        s.check(2);
        expect(foreign).toEqual(missing);
        expect(foreign.total).toBe(0);
      }
    });
  });

  c.scenario('recherche', 'recherche HTTP', async (s) => {
    await both(s);
    await s.bothWays(async ({ self, other }) => {
      const token = s.token(self);
      const res = await s.http.post('/courriers/recherche', token).send({ fullText: other.searchTerm }).expect(200);
      noLeak(s, res.body, other, 'recherche HTTP');
      s.check();
      expect((res.body as { total: number }).total).toBe(0);
      const own = await s.http.post('/courriers/recherche', token).send({ fullText: self.searchTerm }).expect(200);
      s.check();
      expect((own.body as { total: number }).total).toBe(1);
    });
  }, 'http');

  // ── Pièces scannées ───────────────────────────────────────────────────────────────────────
  c.scenario('liste', 'pièces scannées en attente', async (s) => {
    await both(s);
    const scanned = s.get(MailScannedDocumentsService);
    await s.bothWays(async ({ self, other }) => {
      const res = await s.asTenant(self, () => scanned.listPending());
      noLeak(s, res, other, 'scans en attente');
      s.check();
      expect(res.rows.map((r) => r.mailScannedDocumentId)).toContain(sd(s, self).scanId);
      expect(res.rows.map((r) => r.mailScannedDocumentId)).not.toContain(sd(s, other).scanId);
      await expectIndistinguishable((id) => s.asTenant(self, () => scanned.getById(id)), sd(s, other).scanId);
    });
  });

  c.scenario('telechargement', 'contenu d’un scan : chemin du tenant, scan d’un autre tenant introuvable', async (s) => {
    await both(s);
    await s.bothWays(async ({ self, other }) => {
      const token = s.token(self);
      const mine = sd(s, self);
      const res = await s.http.get(`/courriers/documents-scannes/${mine.scanId}/content`, token).buffer(true).parse(binaryParser).expect(200);
      noLeak(s, res.body, other, 'contenu du scan');
      s.check(2);
      expect((res.body as Buffer).equals(PDF(self.marker))).toBe(true);
      expect(mine.scanPath.startsWith(join(self.vaultDir, '_courriers-scans'))).toBe(true);
      await expectIndistinguishableHttp(
        (id) => s.http.get(`/courriers/documents-scannes/${id}/content`, token).buffer(true).parse(binaryParser),
        sd(s, other).scanId,
      );
      await expectIndistinguishableHttp((id) => s.http.get(`/courriers/documents-scannes/${id}`, token), sd(s, other).scanId);
    });
  }, 'http');

  c.scenario('telechargement', 'chemin de scan hors du dossier du tenant traité comme un fichier absent', async (s) => {
    await both(s);
    const scanned = s.get(MailScannedDocumentsService);
    const prisma = s.capp.prisma;
    await s.bothWays(async ({ self, other }) => {
      const mine = sd(s, self);
      const row = await s.asTenant(self, () => scanned.upload(scan('x.pdf', self.marker), null, self.users.admin.auth));
      // La ligne pointe vers le fichier d'un scan de l'autre tenant : refusée comme un fichier absent.
      await s.asTenant(self, () => prisma.mailScannedDocument.update({ where: { mailScannedDocumentId: row.mailScannedDocumentId }, data: { filePath: sd(s, other).scanPath } }));
      const out = await s.asTenant(self, () => scanned.getContentTarget(row.mailScannedDocumentId).then(() => 'ok', (e: { status?: number }) => e.status ?? 0));
      s.check();
      expect(out).toBe(404);
      await s.asTenant(self, () => prisma.mailScannedDocument.delete({ where: { mailScannedDocumentId: row.mailScannedDocumentId } }));
      void mine;
    });
  });

  c.scenario('ecriture', 'dépôt HTTP par jeton : fichier sous le dossier du tenant', async (s) => {
    await both(s);
    await s.bothWays(async ({ self, other }) => {
      const before = listDir(join(other.vaultDir, '_courriers-scans')).length;
      const res = await s.http.post('/courriers/documents-scannes', s.token(self)).attach('file', PDF(self.marker), 'depot.pdf').field('machineName', 'poste').expect(201);
      noLeak(s, res.body, other, 'dépôt de scan');
      s.check(2);
      expect(listDir(join(other.vaultDir, '_courriers-scans')).length).toBe(before);
      expect(readFileSync((res.body as { filePath: string }).filePath ?? '').equals(PDF(self.marker))).toBe(true);
    });
  }, 'http');

  c.scenario('ecriture', 'agent de numérisation : clé propre au tenant (liste, dépôt, clé révoquée ou inconnue)', async (s) => {
    await both(s);
    const keys = { A: await createScanAgentKey(s, s.world.A), B: await createScanAgentKey(s, s.world.B) };
    const revoked = await createScanAgentKey(s, s.world.A, true);
    await s.bothWays(async ({ self, other }) => {
      const key = keys[self.key];
      const list = await s.http.get('/courriers/documents-scannes', undefined).set('X-Api-Key', key).expect(200);
      noLeak(s, list.body, other, 'liste par clé d’agent');
      s.check(2);
      const ids = (list.body as { rows: Array<{ mailScannedDocumentId: number }> }).rows.map((r) => r.mailScannedDocumentId);
      expect(ids).toContain(sd(s, self).scanId);
      expect(ids).not.toContain(sd(s, other).scanId);
      const up = await s.http.post('/courriers/documents-scannes').set('X-Api-Key', key).attach('file', PDF(`agent-${self.marker}`), 'agent.pdf').expect(201);
      const stored = (await s.asTenant(self, () => s.capp.prisma.mailScannedDocument.findUniqueOrThrow({ where: { mailScannedDocumentId: (up.body as { mailScannedDocumentId: number }).mailScannedDocumentId } }))).filePath ?? '';
      s.check();
      expect(stored.startsWith(join(self.vaultDir, '_courriers-scans'))).toBe(true);
    });
    const bad = await s.http.get('/courriers/documents-scannes').set('X-Api-Key', revoked);
    const unknown = await s.http.get('/courriers/documents-scannes').set('X-Api-Key', 'sak_00000000.inconnue');
    const none = await s.http.get('/courriers/documents-scannes');
    // La clé d'agent n'ouvre aucune autre route.
    const other = await s.http.get(`/courriers/${sd(s, s.world.A).arriveeId}`).set('X-Api-Key', keys.A);
    s.check(4);
    expect([bad.status, unknown.status, none.status]).toEqual([401, 401, 401]);
    expect(other.status).toBe(401);
  }, 'http');

  c.scenario('ecriture', 'promotion d’un scan en document : scan d’un autre tenant refusé', async (s) => {
    await both(s);
    const scanned = s.get(MailScannedDocumentsService);
    await s.bothWays(async ({ self, other }) => {
      await expectIndistinguishable((id) => s.asTenant(self, () => scanned.promoteToDocument(id, 'Promu', self.users.admin.auth)), sd(s, other).scanId);
      const own = await s.asTenant(self, () => scanned.upload(scan('p.pdf', self.marker), null, self.users.admin.auth));
      const documentId = await s.asTenant(self, () => scanned.promoteToDocument(own.mailScannedDocumentId, 'Promu', self.users.admin.auth));
      const file = await s.asTenant(self, () => s.capp.prisma.documentFile.findFirstOrThrow({ where: { version: { documentId } } }));
      s.check(2);
      expect(await self.store.exists(file.fileId, '.pdf')).toBe(true);
      expect(await other.store.exists(file.fileId, '.pdf')).toBe(false);
    });
  });

  // ── Imputations (destinataires) ───────────────────────────────────────────────────────────
  c.scenario('ecriture', 'imputation : courrier, imputé et type d’un autre tenant', async (s) => {
    await both(s);
    const inputations = s.get(MailInputationsService);
    await s.bothWays(async ({ self, other }) => {
      const mine = sd(s, self);
      const o = sd(s, other);
      const user = self.users.admin.auth;
      const base = { mailId: mine.arriveeId, userGroupId: self.users.reader.userGroupId, mailInputationTypeId: mine.inputationTypeId };
      await expectIndistinguishable((id) => s.asTenant(self, () => inputations.create({ ...base, mailId: id }, user)), o.arriveeId);
      await expectIndistinguishable((id) => s.asTenant(self, () => inputations.create({ ...base, userGroupId: id }, user)), other.users.reader.userGroupId);
      await expectIndistinguishable((id) => s.asTenant(self, () => inputations.create({ ...base, mailInputationTypeId: id }, user)), o.inputationTypeId);
      await expectIndistinguishable((id) => s.asTenant(self, () => inputations.remove(id, user)), o.inputationId);
      await expectIndistinguishable((id) => s.asTenant(self, () => inputations.treatOnRead(id, new Date())), o.arriveeId);
      const intact = await s.asTenant(other, () => s.capp.prisma.mailInputation.count({ where: { mailInputationId: o.inputationId, dateTreated: null } }));
      s.check();
      expect(intact).toBe(1);
      const ok = await s.asTenant(self, () => inputations.create(base, user));
      noLeak(s, ok, other, 'imputation');
      await s.asTenant(self, () => inputations.remove(ok.mailInputationId, user));
    });
  });

  c.scenario('ecriture', 'imputations HTTP : traitement et suppression d’un autre tenant', async (s) => {
    await both(s);
    await s.bothWays(async ({ self, other }) => {
      const token = s.token(self);
      await expectIndistinguishableHttp((id) => s.http.delete(`/courriers/imputations/${id}`, token), sd(s, other).inputationId);
      await expectIndistinguishableHttp((id) => s.http.post(`/courriers/${id}/imputations/traiter`, token).send({}), sd(s, other).arriveeId, { status: '4xx' });
    });
  }, 'http');

  // ── Documents liés ────────────────────────────────────────────────────────────────────────
  c.scenario('ecriture', 'rattachement et lecture des documents d’un courrier', async (s) => {
    await both(s);
    const docs = s.get(MailDocumentsService);
    await s.bothWays(async ({ self, other }) => {
      const mine = sd(s, self);
      const user = self.users.admin.auth;
      await expectIndistinguishable((id) => s.asTenant(self, () => docs.link(id, self.docs.alpha.documentId, false, user)), sd(s, other).arriveeId);
      await expectIndistinguishable((id) => s.asTenant(self, () => docs.link(mine.arriveeId, id, false, user)), other.docs.alpha.documentId);
      const linked = await s.asTenant(self, () => docs.link(mine.arriveeId, self.docs.alpha.documentId, false, user));
      noLeak(s, linked, other, 'document lié');
      const list = await s.asTenant(self, () => docs.listForMail(mine.arriveeId));
      noLeak(s, list, other, 'documents du courrier');
      const foreign = await s.asTenant(self, () => docs.listForMail(sd(s, other).arriveeId));
      s.check();
      expect(foreign).toEqual([]);
      const gone = await s.asTenant(self, () => docs.unlink(sd(s, other).arriveeId, other.docs.alpha.documentId));
      s.check();
      expect(gone.unlinked).toBe(0);
      await s.asTenant(self, () => docs.unlink(mine.arriveeId, self.docs.alpha.documentId));
    });
  });

  // ── Référentiels, organigramme ────────────────────────────────────────────────────────────
  c.scenario('ecriture', 'référentiels de courrier : modification et désactivation croisées', async (s) => {
    await both(s);
    const ref = s.get(MailReferentialsService);
    await s.bothWays(async ({ self, other }) => {
      const o = sd(s, other);
      const calls: Array<[string, (id: number) => Promise<unknown>, number]> = [
        ['nature', (id) => ref.updateNature(id, 'Modifiée'), o.natureId],
        ['nature (désactivation)', (id) => ref.deactivateNature(id), o.natureId],
        ['objet', (id) => ref.updateObjet(id, { label: 'Modifié' }), o.objetId],
        ['objet (désactivation)', (id) => ref.deactivateObjet(id), o.objetId],
        ['type de départ', (id) => ref.updateDepartType(id, 'Modifié'), o.departTypeId],
        ['type de départ (désactivation)', (id) => ref.deactivateDepartType(id), o.departTypeId],
        ['confidentialité', (id) => ref.updateConfidentialite(id, 'Modifiée'), o.confId],
        ['confidentialité (désactivation)', (id) => ref.deactivateConfidentialite(id), o.confId],
        ['type d’imputation', (id) => ref.updateInputationType(id, { label: 'Modifié' }), o.inputationTypeId],
        ['type d’imputation (désactivation)', (id) => ref.deactivateInputationType(id), o.inputationTypeId],
        ['correspondant', (id) => ref.updateExternalEntity(id, { label: 'Modifié' }), o.entityId],
        ['correspondant (désactivation)', (id) => ref.deactivateExternalEntity(id), o.entityId],
        ['valeurs personnalisées', (id) => ref.listCustomValues(id) as Promise<unknown>, o.entityId],
      ];
      for (const [name, call, foreign] of calls) {
        await expectIndistinguishable((id) => s.asTenant(self, () => call(id)), foreign, name.startsWith('valeurs') ? { status: 'ok' } : undefined);
      }
      await expectIndistinguishable((id) => s.asTenant(self, () => ref.createExternalEntity({ label: 'Avec type', externalEntityTypeId: id })), o.entityTypeId);
      await expectIndistinguishable((id) => s.asTenant(self, () => ref.updateExternalEntity(sd(s, self).entityId, { externalEntityTypeId: id })), o.entityTypeId);
      const intact = await s.asTenant(other, () => s.capp.prisma.mailNature.findUniqueOrThrow({ where: { mailNatureId: o.natureId } }));
      s.check(2);
      expect(intact.label).toBe('Lettre');
      expect(intact.isActive).toBe(true);
      for (const list of [await s.asTenant(self, () => ref.listNatures()), await s.asTenant(self, () => ref.listObjets()), await s.asTenant(self, () => ref.listExternalEntities()), await s.asTenant(self, () => ref.listConfidentialites()), await s.asTenant(self, () => ref.listInputationTypes()), await s.asTenant(self, () => ref.listDepartTypes())]) {
        noLeak(s, list, other, 'référentiel de courrier');
      }
    });
  });

  c.scenario('ecriture', 'référentiels : même libellé accepté dans chaque tenant, HTTP', async (s) => {
    await both(s);
    const label = `Nature commune ${s.world.tag}`;
    await s.bothWays(async ({ self, other }) => {
      const token = s.token(self);
      const ok = await s.http.post('/courriers/referentials/natures', token).send({ label }).expect(201);
      noLeak(s, ok.body, other, 'création de nature');
      const dup = await s.http.post('/courriers/referentials/natures', token).send({ label });
      s.check();
      expect(dup.status).toBe(409);
      await expectIndistinguishableHttp((id) => s.http.patch(`/courriers/referentials/natures/${id}`, token).send({ label: 'Z' }), sd(s, other).natureId);
      await expectIndistinguishableHttp((id) => s.http.delete(`/courriers/referentials/natures/${id}`, token), sd(s, other).natureId);
    });
  }, 'http');

  c.scenario('ecriture', 'organigramme : nœuds et rôles d’un autre tenant', async (s) => {
    await both(s);
    const org = s.get(OrganigrammeService);
    await s.bothWays(async ({ self, other }) => {
      const o = sd(s, other);
      await expectIndistinguishable((id) => s.asTenant(self, () => org.update(id, { label: 'X' })), o.organigrammeId);
      await expectIndistinguishable((id) => s.asTenant(self, () => org.reparent(id, null)), o.organigrammeId);
      await expectIndistinguishable((id) => s.asTenant(self, () => org.deactivate(id)), o.organigrammeId);
      await expectIndistinguishable((id) => s.asTenant(self, () => org.create({ label: 'Enfant', parentId: id })), o.organigrammeId, { status: 400 });
      await expectIndistinguishable((id) => s.asTenant(self, () => org.assignRole(id, null)), other.role.roleId);
      await expectIndistinguishable((id) => s.asTenant(self, () => org.assignRole(self.role.roleId, id)), o.organigrammeId, { status: 400 });
      await expectIndistinguishable((id) => s.asTenant(self, () => org.reparent(sd(s, self).organigrammeId, id)), o.organigrammeId, { status: 400 });
      const list = await s.asTenant(self, () => org.list());
      noLeak(s, list, other, 'organigramme');
      noLeak(s, await s.asTenant(self, () => org.listRoleAssignments()), other, 'rôles de l’organigramme');
      const intact = await s.asTenant(other, () => s.capp.prisma.organigramme.findUniqueOrThrow({ where: { organigrammeId: o.organigrammeId } }));
      s.check();
      expect(intact.isActive).toBe(true);
    });
  });

  // ── Tableau de bord ───────────────────────────────────────────────────────────────────────
  c.scenario('lecture', 'tableau de bord : les courriers de l’autre tenant ne changent aucun chiffre', async (s) => {
    await both(s);
    const dash = s.get(DashboardService);
    const { A, B } = s.world;
    const filter = { granularity: 'day', basis: 'created_at' } as never;
    const snapshot = async (t: TenantWorld) => JSON.stringify([
      await s.asTenant(t, () => dash.synthese(t.users.admin.auth, filter)),
      await s.asTenant(t, () => dash.files(t.users.admin.auth, filter)),
      await s.asTenant(t, () => dash.alertes(t.users.admin.auth, filter)),
      await s.asTenant(t, () => dash.flux(t.users.admin.auth, filter)),
    ]);
    const before = await snapshot(A);
    const extra = await s.asTenant(B, () =>
      s.capp.prisma.mail.createMany({ data: Array.from({ length: 3 }, (_, i) => ({ title: `Charge B ${i}`, date: new Date(), mailType: 0, status: 1, destinataireRoleId: B.role.roleId, dateEnregistrementCourrier: new Date() })) }),
    );
    const after = await snapshot(A);
    s.check(2);
    expect(extra.count).toBe(3);
    expect(after).toBe(before);
    expectNoLeak(JSON.parse(after), B.forbidden, 'tableau de bord');
    // et dans l'autre sens
    const bBefore = await snapshot(B);
    await s.asTenant(A, () => s.capp.prisma.mail.deleteMany({ where: { title: { startsWith: 'Charge A' } } }));
    expect(await snapshot(B)).toBe(bBefore);
    s.check();
    await s.asTenant(B, () => s.capp.prisma.mail.deleteMany({ where: { title: { startsWith: 'Charge B' } } }));
  });

  c.scenario('lecture', 'tableau de bord HTTP et agencement par utilisateur', async (s) => {
    await both(s);
    await s.bothWays(async ({ self, other }) => {
      const token = s.token(self);
      for (const path of ['alertes', 'files', 'synthese', 'flux', 'retards', 'charge', 'hygiene']) {
        const res = await s.http.post(`/courriers/dashboard/${path}`, token).send({});
        noLeak(s, responseBody(res), other, `tableau de bord ${path}`);
        s.check();
        expect(res.status).toBeLessThan(500);
      }
      const layout = await s.http.get('/courriers/dashboard/layout', token).expect(200);
      noLeak(s, layout.body, other, 'agencement');
      const rep = await s.http.post('/courriers/dashboard/repartition', token).send({ dimension: 'nature' });
      noLeak(s, responseBody(rep), other, 'répartition');
    });
  }, 'http');

  c.scenario('lecture', 'fiche d’imputation d’un courrier d’un autre tenant', async (s) => {
    await both(s);
    await s.bothWays(async ({ self, other }) => {
      const token = s.token(self);
      await expectIndistinguishableHttp((id) => s.http.post(`/courriers/${id}/fiche-imputation/pdf`, token), sd(s, other).arriveeId, { status: '4xx' });
      void ids;
    });
  }, 'http');
});
