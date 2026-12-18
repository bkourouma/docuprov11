// Campagne d'étanchéité — module `intercalaires` : les catégories sont COMMUNES (même contenu pour
// tous les tenants) ; les éléments listés et imprimés sont ceux du tenant courant uniquement.
import { getPageCount } from '@archivage/pdf';
import { IntercalairesModule } from '../../modules/intercalaires/intercalaires.module';
import { IntercalairesService } from '../../modules/intercalaires/intercalaires.service';
import { binaryParser, describeCampaign, expectIndistinguishable, expectIndistinguishableHttp } from './harness/index.fake';

describeCampaign({ module: 'intercalaires', title: 'intercalaires', modules: [IntercalairesModule] }, (c) => {
  c.scenario('liste', 'catégories communes et éléments du tenant', async (s) => {
    const svc = s.get(IntercalairesService);
    await s.bothWays(async ({ self, other }) => {
      const cats = await s.asTenant(self, () => svc.listCategories());
      const catsOther = await s.asTenant(other, () => svc.listCategories());
      s.check();
      expect(cats).toEqual(catsOther);
      const expected: Array<[string, number]> = [['TYPE_DOCUMENT', 2], ['PLAN', 1], ['LOCALISATION', 1], ['DOSSIER', 2], ['BLANK', 0]];
      for (const [code, count] of expected) {
        const items = await s.asTenant(self, () => svc.listItems(code));
        s.noLeak(items, other, `éléments ${code}`);
        s.check();
        expect(items.length).toBe(count);
      }
      await expectIndistinguishable(() => s.asTenant(self, () => svc.listItems('INCONNUE')), 0, { status: 400 });
    });
  });

  c.scenario('telechargement', 'génération avec des identifiants d’un autre tenant', async (s) => {
    const svc = s.get(IntercalairesService);
    await s.bothWays(async ({ self, other }) => {
      const run = (cat: string, ids: number[]) => s.asTenant(self, () => svc.generate(cat, ids));
      const own = await run('DOSSIER', [self.dossier.dossierId]);
      s.check();
      expect(Buffer.from(own.slice(0, 4)).toString('latin1')).toBe('%PDF');
      await expectIndistinguishable((id) => run('DOSSIER', [id]), other.dossier.dossierId, { status: 400 });
      await expectIndistinguishable((id) => run('TYPE_DOCUMENT', [id]), other.documentType.documentTypeId, { status: 400 });
      await expectIndistinguishable((id) => run('PLAN', [id]), other.plan.planId, { status: 400 });
      await expectIndistinguishable((id) => run('LOCALISATION', [id]), other.location.locationId, { status: 400 });
      // Sélection mixte : l'identifiant d'un autre tenant est ignoré comme un identifiant inexistant
      // (les PDF portent des horodatages : on compare le nombre de pages, pas la taille ni les octets).
      const withForeign = await run('DOSSIER', [self.dossier.dossierId, other.dossier.dossierId]);
      const withMissing = await run('DOSSIER', [self.dossier.dossierId, 2_000_000_000]);
      s.noLeak(Buffer.from(withForeign), other, 'PDF mixte');
      s.check();
      expect(await getPageCount(withForeign)).toBe(await getPageCount(withMissing));
      expect(await getPageCount(withForeign)).toBe(await getPageCount(own));
    });
  });

  c.scenario('telechargement', 'génération par HTTP', async (s) => {
    await s.bothWays(async ({ self, other }) => {
      const token = s.token(self);
      const res = await s.http.post('/intercalaires/generate', token).send({ category: 'DOSSIER', itemIds: [self.dossier.dossierId] }).buffer(true).parse(binaryParser).expect(200);
      s.noLeak(res.body, other, 'PDF');
      await expectIndistinguishableHttp(
        (id) => s.http.post('/intercalaires/generate', token).send({ category: 'DOSSIER', itemIds: [id] }),
        other.dossier.dossierId,
        { status: 400 },
      );
      const items = await s.http.get('/intercalaires/items?category=DOSSIER', token).expect(200);
      s.noLeak(items.body, other, 'éléments HTTP');
    });
  }, 'http');
});
