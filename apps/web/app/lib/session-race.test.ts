/**
 * Un 401 ne ferme que la session qui a émis la requête.
 *
 * Séquence rejouée pour CHAQUE client qui parle à l'API : la requête A part avec le jeton de la
 * première personne, celle-ci se déconnecte, une autre se connecte, puis le 401 de A arrive.
 * Le jeton de la seconde personne doit rester en place, sans retour à l'écran de connexion.
 */
import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { governanceApi } from '../gouvernance/gouvernance-api';
import { semanticApi } from '../recherche-ia/semantic-api';
import { apiFetch, apiJson } from './api';
import { listConversations } from './assistant-api';
import { docVersionsApi } from './doc-versions';
import { redactionApi } from './redaction';
import { requestOptional } from './workflows-api';

interface FakeWindow {
  localStorage: {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
    removeItem(key: string): void;
  };
  location: { pathname: string; search: string; hash: string; href: string };
}

const g = globalThis as unknown as { window?: FakeWindow; fetch: typeof fetch };
const realFetch = g.fetch;

let win: FakeWindow;
/** Requêtes parties, dans l'ordre : l'en-tête d'envoi et de quoi répondre plus tard. */
let sent: Array<{ authorization: string | undefined; respond: (res: Response) => void }>;

function authorizationOf(init: RequestInit | undefined): string | undefined {
  const headers = init?.headers;
  if (!headers) return undefined;
  if (headers instanceof Headers) return headers.get('Authorization') ?? undefined;
  return (headers as Record<string, string>).Authorization;
}

beforeEach(() => {
  const store = new Map<string, string>([['token', 'jeton-alice']]);
  win = {
    localStorage: {
      getItem: (key) => store.get(key) ?? null,
      setItem: (key, value) => void store.set(key, value),
      removeItem: (key) => void store.delete(key),
    },
    location: { pathname: '/courriers/suivi', search: '?page=2', hash: '', href: '' },
  };
  g.window = win;
  sent = [];
  // Chaque requête reste en vol jusqu'à ce que le test y réponde.
  g.fetch = ((_input: RequestInfo | URL, init?: RequestInit) =>
    new Promise<Response>((respond) => {
      sent.push({ authorization: authorizationOf(init), respond });
    })) as typeof fetch;
});

afterEach(() => {
  g.fetch = realFetch;
  delete g.window;
});

const unauthorized = (): Response =>
  new Response(JSON.stringify({ code: 401, message: 'Unauthorized' }), {
    status: 401,
    headers: { 'Content-Type': 'application/json' },
  });

/** Déconnexion (comme `AuthShell.logout`), puis connexion d'une autre personne (comme l'écran de connexion). */
function logoutThenLoginAs(token: string): void {
  win.localStorage.removeItem('token');
  win.location.pathname = '/login';
  win.location.search = '';
  win.localStorage.setItem('token', token);
  win.location.pathname = '/dashboards';
}

/** Un appel par client HTTP de l'application. */
const CLIENTS: Array<{ name: string; call: () => Promise<unknown> }> = [
  { name: 'apiFetch', call: () => apiFetch('/courriers') },
  { name: 'apiJson', call: () => apiJson('/auth/me') },
  {
    name: 'docVersionsApi.create',
    call: () => docVersionsApi.create(1, new File(['%PDF'], 'a.pdf')),
  },
  { name: 'redactionApi', call: () => redactionApi.listTemplates() },
  { name: 'governanceApi', call: () => governanceApi.dashboard() },
  { name: 'assistant-api', call: () => listConversations() },
  { name: 'workflows-api', call: () => requestOptional('/workflows/inbox') },
  { name: 'semanticApi', call: () => semanticApi.search('contrat') },
];

for (const client of CLIENTS) {
  test(`${client.name} : le 401 d’une requête partie avant la déconnexion laisse le jeton de la connexion suivante`, async () => {
    const requestA = client.call().then(
      () => 'réussie',
      () => 'échouée',
    );
    assert.equal(sent.length, 1, 'la requête A est partie');
    assert.equal(sent[0]?.authorization, 'Bearer jeton-alice');

    logoutThenLoginAs('jeton-bob');
    sent[0]?.respond(unauthorized());

    assert.equal(await requestA, 'échouée');
    assert.equal(win.localStorage.getItem('token'), 'jeton-bob', 'le nouveau jeton reste');
    assert.equal(win.location.href, '', 'aucun retour à l’écran de connexion');
  });

  test(`${client.name} : le 401 d’une requête de la session en place la ferme toujours`, async () => {
    const request = client.call().then(
      () => 'réussie',
      () => 'échouée',
    );
    sent[0]?.respond(unauthorized());

    assert.equal(await request, 'échouée');
    assert.equal(win.localStorage.getItem('token'), null, 'le jeton refusé est retiré');
    assert.equal(win.location.href, '/login?next=%2Fcourriers%2Fsuivi%3Fpage%3D2&expired=1');
  });
}

test('déconnexion seule : le 401 tardif ne redirige pas une seconde fois et ne touche à rien', async () => {
  const requestA = apiFetch('/courriers').catch(() => 'échouée');
  win.localStorage.removeItem('token');
  win.location.pathname = '/login';
  sent[0]?.respond(unauthorized());
  assert.equal(await requestA, 'échouée');
  assert.equal(win.localStorage.getItem('token'), null);
  assert.equal(win.location.href, '');
});

test('jeton changé dans un autre onglet pendant le trajet : le nouveau jeton reste', async () => {
  const requestA = apiFetch('/courriers').catch(() => 'échouée');
  // L'autre onglet écrit dans le même `localStorage` ; cet onglet n'a pas changé de page.
  win.localStorage.setItem('token', 'jeton-autre-onglet');
  sent[0]?.respond(unauthorized());
  assert.equal(await requestA, 'échouée');
  assert.equal(win.localStorage.getItem('token'), 'jeton-autre-onglet');
  assert.equal(win.location.href, '');
});

test('requête partie SANS jeton, connexion entre-temps : son 401 ne retire pas le jeton posé depuis', async () => {
  win.localStorage.removeItem('token');
  const requestA = apiFetch('/courriers').catch(() => 'échouée');
  assert.equal(sent[0]?.authorization, undefined);
  win.localStorage.setItem('token', 'jeton-bob');
  sent[0]?.respond(unauthorized());
  assert.equal(await requestA, 'échouée');
  assert.equal(win.localStorage.getItem('token'), 'jeton-bob');
  assert.equal(win.location.href, '');
});

test('deux requêtes de la même session refusées ensemble : une seule sortie de session', async () => {
  const first = apiFetch('/a').catch(() => 'échouée');
  const second = apiFetch('/b').catch(() => 'échouée');
  sent[0]?.respond(unauthorized());
  assert.equal(await first, 'échouée');
  assert.equal(win.location.href, '/login?next=%2Fcourriers%2Fsuivi%3Fpage%3D2&expired=1');

  // Reconnexion immédiate, avant que la seconde réponse n'arrive.
  win.location.href = '';
  win.localStorage.setItem('token', 'jeton-bob');
  win.location.pathname = '/dashboards';
  sent[1]?.respond(unauthorized());
  assert.equal(await second, 'échouée');
  assert.equal(win.localStorage.getItem('token'), 'jeton-bob');
  assert.equal(win.location.href, '');
});
