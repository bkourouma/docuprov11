// Campagne d'étanchéité — module `spaces` : espaces GED, membres, documents rattachés, publication par
// slug (le même slug peut exister dans deux tenants), candidats membres.
import { SpacesModule } from '../../modules/spaces/spaces.module';
import { SpacesService } from '../../modules/spaces/spaces.service';
import {
  type Scenario,
  type TenantWorld,
  describeCampaign,
  expectIndistinguishable,
  expectIndistinguishableHttp,
  expectNoLeak,
  responseBody,
} from './harness/index.fake';

interface SpaceSeed {
  spaceId: number;
  memberId: number;
  privateId: number;
}
const seeds = new Map<number, SpaceSeed>();

describeCampaign({ module: 'spaces', title: 'espaces GED', modules: [SpacesModule] }, (c) => {
  const seed = async (s: Scenario, t: TenantWorld): Promise<SpaceSeed> => {
    const hit = seeds.get(t.tenantId);
    if (hit) return hit;
    const svc = s.get(SpacesService);
    const admin = t.users.admin.auth;
    const space = await s.asTenant(t, () => svc.create({ label: 'Espace partagé', kind: 1 }, admin));
    const priv = await s.asTenant(t, () => svc.create({ label: 'Espace privé', kind: 0 }, admin));
    const member = await s.asTenant(t, () => svc.addMember(space.gedSpaceId, { userGroupId: t.users.member.userGroupId, permission: 1 }, admin));
    await s.asTenant(t, () => svc.attachDocument(space.gedSpaceId, { documentId: t.docs.alpha.documentId }, admin));
    const out = { spaceId: space.gedSpaceId, memberId: member.gedSpaceMemberId, privateId: priv.gedSpaceId };
    seeds.set(t.tenantId, out);
    return out;
  };
  const both = async (s: Scenario) => ({ a: await seed(s, s.world.A), b: await seed(s, s.world.B) });
  const sd = (t: TenantWorld): SpaceSeed => seeds.get(t.tenantId) as SpaceSeed;

  c.scenario('lecture', 'liste et détail des espaces', async (s) => {
    await both(s);
    const svc = s.get(SpacesService);
    await s.bothWays(async ({ self, other }) => {
      const admin = self.users.admin.auth;
      const list = await s.asTenant(self, () => svc.list(admin));
      s.noLeak(list, other, 'liste des espaces');
      s.check();
      expect(list.map((x) => x.gedSpaceId)).toEqual(expect.arrayContaining([sd(self).spaceId]));
      expect(list.map((x) => x.gedSpaceId)).not.toContain(sd(other).spaceId);
      const detail = await s.asTenant(self, () => svc.getDetail(sd(self).spaceId, admin));
      s.noLeak(detail, other, 'détail');
      await expectIndistinguishable((id) => s.asTenant(self, () => svc.getDetail(id, admin)), sd(other).spaceId);
      await expectIndistinguishable((id) => s.asTenant(self, () => svc.listMembers(id, admin)), sd(other).spaceId);
      await expectIndistinguishable((id) => s.asTenant(self, () => svc.listDocuments(id, admin, { limit: 50, offset: 0 })), sd(other).spaceId);
      const docs = await s.asTenant(self, () => svc.listDocuments(sd(self).spaceId, admin, { limit: 50, offset: 0 }));
      s.noLeak(docs, other, 'documents de l’espace');
      s.noLeak(await s.asTenant(self, () => svc.memberCandidates(admin)), other, 'candidats membres');
    });
  });

  c.scenario('lecture', 'lecture HTTP des espaces', async (s) => {
    await both(s);
    await s.bothWays(async ({ self, other }) => {
      const token = s.token(self);
      const list = await s.http.get('/spaces', token).expect(200);
      s.noLeak(list.body, other, 'liste HTTP');
      for (const sub of ['', '/members', '/documents']) {
        await expectIndistinguishableHttp((id) => s.http.get(`/spaces/${id}${sub}`, token), sd(other).spaceId);
      }
      const cand = await s.http.get('/spaces/member-candidates', token).expect(200);
      s.noLeak(cand.body, other, 'candidats HTTP');
      // sans le menu « Espaces » (utilisateur sans droit), l'accès est refusé
      const denied = await s.http.get('/spaces', s.token(self, 'reader'));
      s.check();
      expect(denied.status).toBe(403);
    });
  }, 'http');

  c.scenario('ecriture', 'modification, membres et publication d’un espace d’un autre tenant', async (s) => {
    await both(s);
    const svc = s.get(SpacesService);
    await s.bothWays(async ({ self, other }) => {
      const admin = self.users.admin.auth;
      const o = sd(other);
      await expectIndistinguishable((id) => s.asTenant(self, () => svc.update(id, { label: 'Renommé' }, admin)), o.spaceId);
      await expectIndistinguishable((id) => s.asTenant(self, () => svc.remove(id, admin)), o.spaceId);
      await expectIndistinguishable((id) => s.asTenant(self, () => svc.addMember(id, { userGroupId: self.users.reader.userGroupId, permission: 0 }, admin)), o.spaceId);
      await expectIndistinguishable((id) => s.asTenant(self, () => svc.publish(id, {}, admin)), o.spaceId);
      await expectIndistinguishable((id) => s.asTenant(self, () => svc.unpublish(id, admin)), o.spaceId);
      await expectIndistinguishable((id) => s.asTenant(self, () => svc.attachDocument(id, { documentId: self.docs.beta.documentId }, admin)), o.spaceId);
      // membre d'un autre tenant désigné dans un espace du tenant
      await expectIndistinguishable((id) => s.asTenant(self, () => svc.updateMember(sd(self).spaceId, id, { permission: 2 }, admin)), o.memberId);
      await expectIndistinguishable((id) => s.asTenant(self, () => svc.removeMember(sd(self).spaceId, id, admin)), o.memberId);
      await expectIndistinguishable((id) => s.asTenant(self, () => svc.updateMember(id, o.memberId, { permission: 2 }, admin)), o.spaceId);
      const intact = await s.asTenant(other, () => s.capp.prisma.gedSpace.findUniqueOrThrow({ where: { gedSpaceId: o.spaceId } }));
      const member = await s.asTenant(other, () => s.capp.prisma.gedSpaceMember.findUniqueOrThrow({ where: { gedSpaceMemberId: o.memberId } }));
      s.check(3);
      expect(intact.label).toBe('Espace partagé');
      expect(intact.isActive).toBe(true);
      expect(member.permission).toBe(1);
    });
  });

  c.scenario('ecriture', 'bénéficiaires et documents d’un autre tenant refusés', async (s) => {
    await both(s);
    const svc = s.get(SpacesService);
    await s.bothWays(async ({ self, other }) => {
      const admin = self.users.admin.auth;
      const mine = sd(self);
      await expectIndistinguishable((id) => s.asTenant(self, () => svc.addMember(mine.spaceId, { userGroupId: id, permission: 0 }, admin)), other.users.reader.userGroupId, { status: 400 });
      await expectIndistinguishable((id) => s.asTenant(self, () => svc.addMember(mine.spaceId, { roleId: id, permission: 0 }, admin)), other.role.roleId, { status: 400 });
      await expectIndistinguishable((id) => s.asTenant(self, () => svc.attachDocument(mine.spaceId, { documentId: id }, admin)), other.docs.beta.documentId);
      await expectIndistinguishable((id) => s.asTenant(self, () => svc.detachDocument(mine.spaceId, id, admin)), other.docs.alpha.documentId);
      const count = await s.asTenant(self, () => s.capp.prisma.gedSpaceMember.count({ where: { spaceId: mine.spaceId } }));
      const docs = await s.asTenant(self, () => s.capp.prisma.gedSpaceDocument.count({ where: { spaceId: mine.spaceId } }));
      s.check(2);
      expect(count).toBe(1);
      expect(docs).toBe(1);
    });
  });

  c.scenario('ecriture', 'écritures HTTP : espace, membre et document d’un autre tenant', async (s) => {
    await both(s);
    await s.bothWays(async ({ self, other }) => {
      const token = s.token(self);
      const o = sd(other);
      await expectIndistinguishableHttp((id) => s.http.patch(`/spaces/${id}`, token).send({ label: 'X' }), o.spaceId);
      await expectIndistinguishableHttp((id) => s.http.delete(`/spaces/${id}`, token), o.spaceId);
      await expectIndistinguishableHttp((id) => s.http.post(`/spaces/${id}/members`, token).send({ userGroupId: self.users.reader.userGroupId, permission: 0 }), o.spaceId);
      await expectIndistinguishableHttp((id) => s.http.delete(`/spaces/${sd(self).spaceId}/members/${id}`, token), o.memberId);
      await expectIndistinguishableHttp((id) => s.http.post(`/spaces/${sd(self).spaceId}/documents`, token).send({ documentId: id }), other.docs.beta.documentId);
      await expectIndistinguishableHttp((id) => s.http.delete(`/spaces/${id}/documents/${other.docs.alpha.documentId}`, token), o.spaceId);
      const created = await s.http.post('/spaces', token).send({ label: 'Créé en HTTP', kind: 2 }).expect(201);
      s.noLeak(created.body, other, 'création HTTP');
      const id = (created.body as { gedSpaceId: number }).gedSpaceId;
      await s.http.delete(`/spaces/${id}`, token).expect(200);
      const gone = await s.http.get(`/spaces/${id}`, token);
      s.check();
      expect(gone.status).toBe(404);
    });
  }, 'http');

  c.scenario('ecriture', 'publication : le même slug dans deux tenants, lecture croisée par slug', async (s) => {
    await both(s);
    const slug = `rapport-${s.world.tag}`;
    const alone = `seul-${s.world.tag}`;
    const { A, B } = s.world;
    for (const t of [A, B]) {
      const res = await s.http.post(`/spaces/${sd(t).spaceId}/publish`, s.token(t)).send({ slug }).expect(200);
      s.noLeak(res.body, t === A ? B : A, 'publication');
    }
    s.check();
    const conflict = await s.http.post(`/spaces/${sd(A).privateId}/publish`, s.token(A)).send({ slug });
    expect([409]).toContain(conflict.status);
    await s.bothWays(async ({ self, other }) => {
      const token = s.token(self);
      const pub = await s.http.get(`/spaces/published/${slug}`, token).expect(200);
      s.noLeak(pub.body, other, 'publication par slug');
      s.check();
      expect((pub.body as { gedSpaceId: number }).gedSpaceId).toBe(sd(self).spaceId);
    });
    // Un slug publié seulement chez B est introuvable pour A, comme un slug inconnu.
    await s.http.post(`/spaces/${sd(B).privateId}/publish`, s.token(B)).send({}).expect(409);
    await s.http.patch(`/spaces/${sd(B).privateId}`, s.token(B)).send({ kind: 1 }).expect(200);
    await s.http.post(`/spaces/${sd(B).privateId}/publish`, s.token(B)).send({ slug: alone }).expect(200);
    const fromA = await s.http.get(`/spaces/published/${alone}`, s.token(A));
    const unknown = await s.http.get(`/spaces/published/inconnu-${s.world.tag}`, s.token(A));
    s.check(2);
    expect(fromA.status).toBe(404);
    expect(responseBody(fromA)).toEqual(responseBody(unknown));
    // Dépublication : libère le slug uniquement dans son tenant.
    await s.http.post(`/spaces/${sd(A).spaceId}/unpublish`, s.token(A)).expect(200);
    const afterA = await s.http.get(`/spaces/published/${slug}`, s.token(A));
    const afterB = await s.http.get(`/spaces/published/${slug}`, s.token(B));
    s.check(2);
    expect(afterA.status).toBe(404);
    expect(afterB.status).toBe(200);
    expectNoLeak(afterB.body, A.forbidden);
  }, 'http');
});
