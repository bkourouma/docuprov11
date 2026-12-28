import { test, expect } from './_helpers/test';
import type { ApiClient } from '../../fixtures';
import {
  MENUS,
  createArrivee,
  createCourrierActor,
  getMail,
  todayIso,
  uploadScan,
} from './_helpers';

/**
 * Règles d'API du courrier : un document scanné s'enregistre une seule fois, et le retrait d'un
 * lien courrier / document ne porte que sur un lien existant.
 */

const DEJA_ENREGISTRE = 'Ce document scanné a déjà été enregistré.';
const INCONNU = 2_000_000_000;

/** File Contrôle d'un destinataire au rôle neuf : elle ne contient que les courriers du test. */
async function fileControle(dest: ApiClient): Promise<number> {
  return ((await dest.get('/courriers/controle')) as { total: number }).total;
}

test.describe('Liens et documents scannés', () => {
  test('COU-100 — un scan s’enregistre une seule fois (409 ensuite, aucun second courrier)', async ({
    api,
    apiAs,
    uniq,
  }) => {
    const dest = await createCourrierActor(api, { prefix: uniq('cou100'), menus: [MENUS.controle] });
    const destApi = await apiAs(dest.username, dest.password);
    const scan = await uploadScan(api, { name: 'courrier-100.pdf' });
    const body = {
      title: uniq('COU-100 Arrivée'),
      date: todayIso(),
      destinataireRoleId: dest.roleId,
      scannedDocumentId: scan.mailScannedDocumentId,
    };

    // Un enregistrement refusé laisse le scan disponible pour un nouvel essai.
    const refuse = await api.raw.post('/courriers/arrivee', { ...body, destinataireRoleId: INCONNU });
    expect(refuse.status()).toBe(400);

    const first = await api.raw.post('/courriers/arrivee', body);
    expect(first.status()).toBe(201);
    const { mailId } = (await first.json()) as { mailId: number };

    const second = await api.raw.post('/courriers/arrivee', body);
    expect(second.status()).toBe(409);
    expect(((await second.json()) as { message: string }).message).toBe(DEJA_ENREGISTRE);
    expect(await fileControle(destApi)).toBe(1);
    expect(await api.get(`/courriers/documents-scannes/${scan.mailScannedDocumentId}`)).toMatchObject({
      isTraite: true,
      mailId,
    });
  });

  test('COU-100 — deux enregistrements simultanés du même scan : un seul courrier', async ({
    api,
    apiAs,
    uniq,
  }) => {
    const dest = await createCourrierActor(api, { prefix: uniq('cou100s'), menus: [MENUS.controle] });
    const destApi = await apiAs(dest.username, dest.password);
    const scan = await uploadScan(api, { name: 'courrier-100s.pdf' });
    const body = {
      title: uniq('COU-100 simultané'),
      date: todayIso(),
      destinataireRoleId: dest.roleId,
      scannedDocumentId: scan.mailScannedDocumentId,
    };

    const res = await Promise.all([
      api.raw.post('/courriers/arrivee', body),
      api.raw.post('/courriers/arrivee', body),
    ]);
    expect(res.map((r) => r.status()).sort()).toEqual([201, 409]);
    expect(await fileControle(destApi)).toBe(1);
  });

  test('COU-101 — retrait d’un lien : 404 si le courrier ou le lien n’existe pas, accepté sinon', async ({
    api,
    uniq,
  }) => {
    const dest = await createCourrierActor(api, { prefix: uniq('cou101'), menus: [MENUS.controle] });
    const scan = await uploadScan(api, { name: 'courrier-101.pdf' });
    const mail = await createArrivee(api, {
      title: uniq('COU-101 Arrivée'),
      destinataireRoleId: dest.roleId,
      scannedDocumentId: scan.mailScannedDocumentId,
    });
    const documentId = (await getMail(api, mail.mailId)).documents[0].documentId as number;

    expect((await api.raw.del(`/courriers/${INCONNU}/documents/${documentId}`)).status()).toBe(404);
    expect((await api.raw.del(`/courriers/${mail.mailId}/documents/${INCONNU}`)).status()).toBe(404);
    expect((await getMail(api, mail.mailId)).documents).toHaveLength(1);

    const removed = await api.raw.del(`/courriers/${mail.mailId}/documents/${documentId}`);
    expect(removed.status()).toBe(200);
    expect(await removed.json()).toEqual({ unlinked: 1 });
    expect((await getMail(api, mail.mailId)).documents).toHaveLength(0);

    // Le lien n'existe plus : un second retrait répond 404.
    expect((await api.raw.del(`/courriers/${mail.mailId}/documents/${documentId}`)).status()).toBe(404);
  });
});
