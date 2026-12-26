// Comparateur « autre tenant » / « inexistant » de la campagne (sans base).
import { MISSING_ID, expectIndistinguishable, expectIndistinguishableHttp } from './harness/assertions.fake';

// L'identifiant 26 coïncide avec le jour d'une date et avec un compteur du corps.
const body = { period: { to: '2026-12-26' }, total: 26, rows: [] as number[] };

describe('comparateur de réponses de la campagne', () => {
  const http = (answer: (id: number) => unknown) => (id: number) => Promise.resolve({ status: 200, body: answer(id) });

  it('accepte deux réponses identiques dont une valeur égale l’identifiant étranger', async () => {
    await expect(expectIndistinguishableHttp(http(() => body), 26, { status: 'ok' })).resolves.toBeDefined();
    await expect(expectIndistinguishable(() => body, 26, { status: 'ok' })).resolves.toBeDefined();
  });

  it('accepte l’écho de l’identifiant demandé', async () => {
    const echo = (id: number) => ({ ...body, label: `Programme #${id}` });
    await expect(expectIndistinguishableHttp(http(echo), 26, { status: 'ok' })).resolves.toBeDefined();
    await expect(expectIndistinguishable(echo, 26, { status: 'ok' })).resolves.toBeDefined();
  });

  it('refuse un écart réel, même sur une valeur égale à l’identifiant étranger', async () => {
    const counted = (id: number) => ({ ...body, total: id === MISSING_ID ? 0 : 26 });
    await expect(expectIndistinguishableHttp(http(counted), 26, { status: 'ok' })).rejects.toThrow('distincte');
    await expect(expectIndistinguishable(counted, 26, { status: 'ok' })).rejects.toThrow('distincte');
  });
});
