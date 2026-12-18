// Campagne d'étanchéité — module `collab` : documents texte collaboratifs (création, session, versions,
// restauration, export, import, mentions), état de travail sous `ARCHIVES/<tenantId>/collab`, contrôle d'accès
// du serveur temps réel. Dépendance externe : convertisseur HTML/DOCX de l'éditeur (doublure du dépôt).
import * as Y from 'yjs';

// Le vrai convertisseur HTML de l'éditeur (ESM pur) n'est pas chargeable sous jest : doublure du dépôt.
jest.mock('@archivage/editor/server', () => jest.requireActual('../../modules/collab/persistence/editor-server.fake'));

import { join } from 'node:path';
import { ConfigService } from '@nestjs/config';
import { decode, sign } from 'jsonwebtoken';
import { CollabAccessService } from '../../modules/collab/access/collab-access.service';
import { CollabModule } from '../../modules/collab/collab.module';
import { CollabPersistenceService } from '../../modules/collab/persistence/collab-persistence.service';
import { SpacesModule } from '../../modules/spaces/spaces.module';
import { SpacesService } from '../../modules/spaces/spaces.service';
import {
  type Scenario,
  type TenantWorld,
  describeCampaign,
  expectIndistinguishable,
  expectIndistinguishableHttp,
} from './harness/index.fake';
import { listDir } from './helpers-c.fake';

interface CollabSeed {
  spaceId: number;
  documentId: number;
}
const seeds = new Map<number, CollabSeed>();

const emptyState = (): Uint8Array => {
  const doc = new Y.Doc();
  doc.getMap('contenu').set('texte', 'etat commun');
  return Y.encodeStateAsUpdate(doc);
};

describeCampaign(
  {
    module: 'collab',
    title: 'éditeur collaboratif (documents texte, état de travail)',
    modules: [CollabModule, SpacesModule],
  },
  (c) => {
    const seed = async (s: Scenario, t: TenantWorld): Promise<CollabSeed> => {
      const hit = seeds.get(t.tenantId);
      if (hit) return hit;
      const space = await s.asTenant(t, () => s.get(SpacesService).create({ label: 'Espace collaboratif', kind: 1 }, t.users.admin.auth));
      const created = await s.http.post('/collab/documents', s.token(t)).send({ spaceId: space.gedSpaceId, label: 'Note commune' }).expect(201);
      const out = { spaceId: space.gedSpaceId, documentId: (created.body as { documentId: number }).documentId };
      seeds.set(t.tenantId, out);
      return out;
    };
    const both = async (s: Scenario) => ({ a: await seed(s, s.world.A), b: await seed(s, s.world.B) });
    const sd = (t: TenantWorld): CollabSeed => seeds.get(t.tenantId) as CollabSeed;
    const collabDir = (t: TenantWorld): string => join(t.vaultDir, 'collab');

    c.scenario('ecriture', 'création : même libellé dans les deux tenants, espace d’un autre tenant refusé', async (s) => {
      await both(s);
      await s.bothWays(async ({ self, other }) => {
        const token = s.token(self);
        const created = await s.http.post('/collab/documents', token).send({ spaceId: sd(self).spaceId, label: 'Note commune' }).expect(201);
        s.noLeak(created.body, other, 'création');
        await expectIndistinguishableHttp(
          (spaceId) => s.http.post('/collab/documents', token).send({ spaceId, label: 'Intrus' }),
          sd(other).spaceId,
          { status: '4xx' },
        );
        await expectIndistinguishableHttp(
          (spaceId) => s.http.post('/collab/documents/import', token).field('spaceId', String(spaceId)).attach('file', Buffer.from('PK'), 'intrus.docx'),
          sd(other).spaceId,
          { status: '4xx' },
        );
        const stray = await s.asTenant(other, () => s.capp.prisma.document.count({ where: { label: 'Intrus' } }));
        s.check();
        expect(stray).toBe(0);
      });
    }, 'http');

    c.scenario('lecture', 'session, export et candidats de mention d’un document d’un autre tenant', async (s) => {
      await both(s);
      await s.bothWays(async ({ self, other }) => {
        const token = s.token(self);
        const o = sd(other).documentId;
        const own = await s.http.get(`/collab/documents/${sd(self).documentId}/session`, token).expect(200);
        s.noLeak(own.body, other, 'session');
        await expectIndistinguishableHttp((id) => s.http.get(`/collab/documents/${id}/session`, token), o);
        await expectIndistinguishableHttp((id) => s.http.get(`/collab/documents/${id}/export.docx`, token), o);
        await expectIndistinguishableHttp((id) => s.http.get(`/collab/documents/${id}/mention-candidates?q=a`, token), o);
        const candidates = await s.http.get(`/collab/documents/${sd(self).documentId}/mention-candidates?q=`, token).expect(200);
        s.noLeak(candidates.body, other, 'candidats de mention');
      });
    }, 'http');

    c.scenario('ecriture', 'versions, restauration et import sur un document d’un autre tenant', async (s) => {
      await both(s);
      await s.bothWays(async ({ self, other }) => {
        const token = s.token(self);
        const o = sd(other).documentId;
        await expectIndistinguishableHttp((id) => s.http.post(`/collab/documents/${id}/versions`, token).send({ changeSummary: 'x' }), o);
        await expectIndistinguishableHttp((id) => s.http.post(`/collab/documents/${id}/restore`, token).send({ versionNumber: 1 }), o, { status: '4xx' });
        await expectIndistinguishableHttp(
          (id) => s.http.post(`/collab/documents/${id}/import`, token).attach('file', Buffer.from('PK'), 'intrus.docx'),
          o,
          { status: '4xx' },
        );
        const versions = await s.asTenant(other, () => s.capp.prisma.documentVersion.count({ where: { documentId: o } }));
        s.check();
        expect(versions).toBeGreaterThanOrEqual(1);
        // une version enregistrée par le tenant ne crée rien chez l'autre
        const before = versions;
        await s.http.post(`/collab/documents/${sd(self).documentId}/versions`, token).send({ changeSummary: 'propre' });
        const after = await s.asTenant(other, () => s.capp.prisma.documentVersion.count({ where: { documentId: o } }));
        s.check();
        expect(after).toBe(before);
      });
    }, 'http');

    c.scenario('ecriture', 'état de travail : fichiers sous le dossier du tenant, jamais celui de l’autre', async (s) => {
      await both(s);
      const persistence = s.get(CollabPersistenceService);
      await s.bothWays(async ({ self, other }) => {
        const own = sd(self).documentId;
        const foreign = sd(other).documentId;
        const base = await s.asTenant(self, async () => {
          const row = await s.capp.prisma.documentVersion.findFirstOrThrow({ where: { documentId: own }, orderBy: { documentVersionId: 'desc' } });
          return row.documentVersionId;
        });
        const beforeOther = listDir(collabDir(other));
        await s.asTenant(self, () => persistence.saveWorkingState(own, emptyState(), base));
        s.check(3);
        expect(listDir(collabDir(self)).some((f) => f.startsWith(String(own)))).toBe(true);
        expect(listDir(collabDir(other))).toEqual(beforeOther);
        // le document de l'autre tenant n'existe pas dans ce contexte : chargement vide, comme un identifiant inconnu
        const foreignLoad = await s.asTenant(self, () => persistence.loadDocument(foreign));
        const missingLoad = await s.asTenant(self, () => persistence.loadDocument(2_000_000_000));
        expect(foreignLoad).toEqual(missingLoad);
        expect(await s.asTenant(self, () => persistence.isCollabDocument(foreign))).toBe(false);
        s.check(2);
        // l'écartement d'un état de travail dans un contexte ne touche pas les fichiers de l'autre
        await s.asTenant(other, () => persistence.discardWorkingState(own));
        expect(listDir(collabDir(self)).some((f) => f.startsWith(String(own)))).toBe(true);
        await s.asTenant(self, () => persistence.discardWorkingState(own));
      });
    });

    c.scenario('lecture', 'serveur temps réel : droits et jeton résolus dans le tenant du jeton', async (s) => {
      await both(s);
      const access = s.get(CollabAccessService);
      await s.bothWays(async ({ self, other }) => {
        // le jeton du harness n'a pas d'expiration : le serveur temps réel l'exige, on en pose une (même secret)
        const claims = decode(s.token(self)) as Record<string, unknown>;
        const token = sign({ ...claims, exp: Math.floor(Date.now() / 1000) + 600 }, s.get(ConfigService).getOrThrow<string>('JWT_SECRET'), { algorithm: 'HS256', noTimestamp: true });
        const verified = access.verifyToken(token);
        s.check(2);
        expect(verified.user.tenantId).toBe(self.tenantId);
        expect(access.peekTenantId(token)).toBe(self.tenantId);
        const user = verified.user;
        const own = await access.resolveMode(sd(self).documentId, user);
        s.check();
        expect(own).not.toBeNull();
        await expectIndistinguishable((id) => access.resolveMode(id, user), sd(other).documentId, { status: 'ok' });
        expect(await access.resolveMode(sd(other).documentId, user)).toBeNull();
        s.check();
      });
    });
  },
);
