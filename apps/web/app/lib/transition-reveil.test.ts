import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { Window } from 'happy-dom';

/**
 * Règle : une navigation (transition React) aboutit toujours, même quand le morceau de page attendu
 * devient disponible pendant le rendu qui l'attend. Next embarque sa propre copie de React : c'est
 * elle qui est vérifiée ici, telle que l'application la charge (production et développement).
 * Elle porte le correctif `patches/next@15.5.19.patch` (https://github.com/facebook/react/pull/36134), à
 * retirer quand la version de Next installée embarque ce changement. Ce test, lui, reste valable.
 */
const require = createRequire(import.meta.url);
const COMPILED = 'next/dist/compiled';

const win = new Window({ url: 'http://localhost/' });
Object.assign(globalThis, {
  window: win,
  document: win.document,
  HTMLIFrameElement: win.HTMLIFrameElement,
});

type ReactModule = typeof import('react');
type ClientModule = typeof import('react-dom/client');

const React = require(`${COMPILED}/react`) as ReactModule;

const tick = () => new Promise((resolve) => setTimeout(resolve, 5));

/** Attend `text` à l'écran, une seconde au plus ; renvoie le dernier texte affiché. */
async function settle(
  container: { textContent: string | null },
  text: string,
): Promise<string | null> {
  for (let i = 0; i < 200 && container.textContent !== text; i += 1) await tick();
  return container.textContent;
}

for (const build of ['production', 'development'] as const) {
  test(`transition : le contenu devenu prêt pendant le rendu est affiché (${build})`, async () => {
    const { createRoot } = require(
      `${COMPILED}/react-dom/cjs/react-dom-client.${build}.js`,
    ) as ClientModule;
    const container = win.document.createElement('div');
    win.document.body.appendChild(container);
    const root = createRoot(container as unknown as Element);

    // Comme un morceau de page reçu par Next : pas encore lu, mais déjà prêt dès qu'on s'y abonne.
    let ready = false;
    const chunk = {
      then(resolve: () => void) {
        ready = true;
        resolve();
      },
    };
    function NextScreen() {
      if (!ready) throw chunk;
      return 'écran suivant';
    }
    const screen = (content: React.ReactNode) =>
      React.createElement(React.Suspense, { fallback: 'chargement' }, content);

    root.render(screen('écran courant'));
    assert.equal(await settle(container, 'écran courant'), 'écran courant');

    React.startTransition(() => root.render(screen(React.createElement(NextScreen))));
    assert.equal(await settle(container, 'écran suivant'), 'écran suivant');
    root.unmount();
  });
}
