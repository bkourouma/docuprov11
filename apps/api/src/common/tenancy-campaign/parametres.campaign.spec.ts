// Campagne d'étanchéité — module `parametres` (identité des e-mails) : paramétrage et logo propres à
// chaque tenant. Les deux routes de logo sont publiques PAR CONCEPTION (client mail sans session) :
// elles ne servent que le logo institutionnel du tenant désigné, sous la même réponse 404 générique
// pour un identifiant court inconnu ou un tenant sans logo.
import { ParametresModule } from '../../modules/parametres/parametres.module';
import { EmailTemplateService } from '../../modules/parametres/email-template.service';
import { binaryParser, describeCampaign, expectHttpNotFound, responseBody } from './harness/index.fake';

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

describeCampaign({ module: 'parametres', title: 'paramètres (identité des e-mails)', modules: [ParametresModule] }, (c) => {
  c.scenario('lecture', 'paramétrage lu et modifié dans le tenant', async (s) => {
    const svc = s.get(EmailTemplateService);
    await s.bothWays(async ({ self, other }) => {
      const own = await s.asTenant(self, () => svc.get());
      s.noLeak(own, other, 'paramétrage');
      s.check();
      expect(own.orgName).toBe(self.emailSetting.orgName);
      const brand = await s.asTenant(self, () => svc.brand());
      s.noLeak(brand, other, 'identité');
      const updated = await s.asTenant(self, () => svc.update({ contactEmail: `contact-${s.world.tag}@exemple.test` }, self.users.admin.auth));
      s.noLeak(updated, other, 'paramétrage modifié');
      const untouched = await s.asTenant(other, () => svc.get());
      s.check();
      expect(untouched.orgName).toBe(other.emailSetting.orgName);
      expect(untouched.contactEmail).not.toBe(updated.contactEmail);
      await s.asTenant(self, () => svc.update({ contactEmail: null }, self.users.admin.auth));
    });
  });

  c.scenario('telechargement', 'logo : dépôt, lecture par session et par identifiant court', async (s) => {
    const prisma = s.capp.prisma;
    const withLogo = async (tenant: typeof s.world.A) => {
      const buf = Buffer.concat([PNG, Buffer.from(`\n${tenant.marker}`)]);
      await s
        .http.post('/parametres/email-template/logo', s.token(tenant))
        .attach('file', buf, 'logo.png')
        .expect(201);
      return buf;
    };
    const bufA = await withLogo(s.world.A);
    const bufB = await withLogo(s.world.B);
    await s.bothWays(async ({ self, other }) => {
      const mine = self.key === 'A' ? bufA : bufB;
      const session = await s.http.get('/parametres/email-template/logo', s.token(self)).buffer(true).parse(binaryParser).expect(200);
      s.noLeak(session.body, other, 'logo (session)');
      s.check();
      expect((session.body as Buffer).equals(mine)).toBe(true);
      const bySlug = await s.http.get(`/parametres/email-template/logo/${self.slug}`).buffer(true).parse(binaryParser).expect(200);
      s.noLeak(bySlug.body, other, 'logo (identifiant court)');
      s.check();
      expect((bySlug.body as Buffer).equals(mine)).toBe(true);
    });
    // Suppression du logo d'un tenant : l'autre conserve le sien.
    await s.http.delete('/parametres/email-template/logo', s.token(s.world.A)).expect(200);
    const afterA = await s.http.get('/parametres/email-template/logo', s.token(s.world.A));
    const afterB = await s.http.get('/parametres/email-template/logo', s.token(s.world.B)).buffer(true).parse(binaryParser);
    s.check(2);
    expect(afterA.status).toBe(404);
    expect(afterB.status).toBe(200);
    expectHttpNotFound(await s.http.get('/parametres/email-template/logo/inconnu-' + s.world.tag));
    const unknown = await s.http.get('/parametres/email-template/logo/inconnu-' + s.world.tag);
    const noLogo = await s.http.get(`/parametres/email-template/logo/${s.world.A.slug}`);
    s.check();
    expect(responseBody(noLogo)).toEqual(responseBody(unknown));
    await s.http.delete('/parametres/email-template/logo', s.token(s.world.B)).expect(200);
    await s.asTenant(s.world.A, () => prisma.emailTemplateSetting.count());
  }, 'http');

  c.scenario('lecture', 'paramétrage par HTTP', async (s) => {
    await s.bothWays(async ({ self, other }) => {
      const res = await s.http.get('/parametres/email-template', s.token(self)).expect(200);
      s.noLeak(res.body, other, 'paramétrage HTTP');
      const refused = await s.http.get('/parametres/email-template', s.token(self, 'reader'));
      s.check();
      expect(refused.status).toBe(403);
    });
  }, 'http');
});
