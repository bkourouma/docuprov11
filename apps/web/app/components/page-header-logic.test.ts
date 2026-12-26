import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement, Fragment, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Button, Dropdown, Popconfirm, Popover, Tooltip } from 'antd';
import {
  OVERFLOW_ACTIVATABLE_SELECTOR,
  breadcrumbRepeatsBar,
  flattenActions,
  overflowClickOutcome,
  overflowPopupSelectors,
  pickVisibleActionIndex,
  splitActions,
  type OverflowClickFacts,
} from './page-header-logic';

const btn = (label: string, type?: string, danger?: boolean) =>
  createElement('button', { key: label, type, danger }, label);
const labelOf = (n: ReactNode) => (n as { props: { children: string } }).props.children;

test('primaire en premier : elle reste visible', () => {
  const list = [btn('a', 'primary'), btn('b'), btn('c'), btn('d')];
  assert.equal(pickVisibleActionIndex(list), 0);
  const { inline, overflow } = splitActions(list);
  assert.deepEqual(inline.map(labelOf), ['a']);
  assert.deepEqual(overflow.map(labelOf), ['b', 'c', 'd']);
});

test('primaire au milieu', () => {
  assert.equal(pickVisibleActionIndex([btn('a'), btn('b', 'primary'), btn('c'), btn('d')]), 1);
});

test('primaire en dernier', () => {
  assert.equal(pickVisibleActionIndex([btn('a'), btn('b'), btn('c'), btn('d', 'primary')]), 3);
});

test('aucune primaire : la première action hors danger', () => {
  const list = [btn('a'), btn('b', 'default'), btn('c'), btn('d')];
  assert.equal(pickVisibleActionIndex(list), 0);
  assert.deepEqual(splitActions(list).overflow.map(labelOf), ['b', 'c', 'd']);
});

test('Nouveau, Modifier, Publier, Supprimer (danger) : Nouveau reste visible', () => {
  const list = [btn('Nouveau'), btn('Modifier'), btn('Publier'), btn('Supprimer', undefined, true)];
  const { inline, overflow } = splitActions(list);
  assert.deepEqual(inline.map(labelOf), ['Nouveau']);
  assert.deepEqual(overflow.map(labelOf), ['Modifier', 'Publier', 'Supprimer']);
});

test('un bouton danger n’est jamais choisi, même primaire', () => {
  assert.equal(
    pickVisibleActionIndex([btn('a'), btn('b', 'primary', true), btn('c'), btn('d')]),
    0,
  );
  assert.equal(
    pickVisibleActionIndex([btn('a', 'primary'), btn('b'), btn('c'), btn('d', 'primary', true)]),
    0,
  );
});

test('toutes danger : la dernière', () => {
  const list = [btn('a', undefined, true), btn('b', undefined, true), btn('c', undefined, true)];
  assert.equal(pickVisibleActionIndex(list), 2);
});

test('plusieurs primaires : la dernière primaire', () => {
  assert.equal(
    pickVisibleActionIndex([btn('a', 'primary'), btn('b'), btn('c', 'primary'), btn('d')]),
    2,
  );
});

test('fragment déroulé : la primaire à l’intérieur est trouvée', () => {
  const list = flattenActions(
    createElement(
      Fragment,
      null,
      btn('a'),
      btn('b', 'primary'),
      createElement(Fragment, null, btn('c'), btn('d')),
    ),
  );
  assert.equal(list.length, 4);
  assert.equal(pickVisibleActionIndex(list), 1);
});

test('fragments voisins : aucune clé en double après aplatissement', () => {
  const list = flattenActions(
    createElement(
      Fragment,
      null,
      createElement(Fragment, null, createElement('i', null, 'a'), createElement('i', null, 'b')),
      createElement(Fragment, null, createElement('i', null, 'c')),
      createElement('i', null, 'd'),
    ),
  );
  const keys = list.map((n) => (n as { key: string }).key);
  assert.equal(keys.length, 4);
  assert.equal(new Set(keys).size, 4);
});

test('texte ou valeur non identifiable : la première (rien n’est danger)', () => {
  assert.equal(pickVisibleActionIndex(['a', 'b', 'c', 'd']), 0);
  assert.equal(pickVisibleActionIndex([]), -1);
  assert.deepEqual(splitActions([]), { inline: [], overflow: [] });
});

// ── Fermeture du popover « Plus » ────────────────────────────────────────────────────────────

const facts = (over: Partial<OverflowClickFacts> = {}): OverflowClickFacts => ({
  activatable: true,
  staticTrigger: false,
  openBefore: false,
  openAfter: false,
  nestedOpenAfter: false,
  ...over,
});

test('Plus : une action simple (bouton qui ouvre une modale) le ferme', () => {
  assert.equal(overflowClickOutcome(facts()), 'close');
});

test('Plus : un clic hors bouton / lien / élément de menu ne change rien', () => {
  assert.equal(overflowClickOutcome(facts({ activatable: false })), 'keep');
  assert.equal(overflowClickOutcome(facts({ activatable: false, nestedOpenAfter: true })), 'keep');
});

test('Plus : bouton « DOCX » (enfant d’un Dropdown) — reconnu au clic, reste ouvert', () => {
  // Ouverture du menu.
  assert.equal(
    overflowClickOutcome(facts({ staticTrigger: true, openAfter: true, nestedOpenAfter: true })),
    'keep',
  );
  // Même si le rendu n'avait pas encore posé « ant-dropdown-open » : la marque statique suffit.
  assert.equal(overflowClickOutcome(facts({ staticTrigger: true })), 'keep');
});

test('Plus : bouton « Dépublier » (enfant d’un Popconfirm) — reconnu à l’ouverture, reste ouvert', () => {
  assert.equal(overflowClickOutcome(facts({ openAfter: true, nestedOpenAfter: true })), 'keep');
});

test('Plus : second clic sur un déclencheur dont le popup était ouvert — bascule, reste ouvert', () => {
  assert.equal(overflowClickOutcome(facts({ openBefore: true })), 'keep');
});

test('Plus : choix dans le menu imbriqué ou « OK » synchrone d’un Popconfirm — se ferme', () => {
  // Le popup imbriqué s'est refermé : plus rien d'ouvert.
  assert.equal(overflowClickOutcome(facts()), 'close');
});

test('Plus : « OK » asynchrone d’un Popconfirm (encore ouvert) — se fermera avec lui', () => {
  assert.equal(overflowClickOutcome(facts({ nestedOpenAfter: true })), 'close-when-nested-closes');
});

test('Plus : table de décision complète (seule une action sans popup ouvert ferme tout de suite)', () => {
  for (const activatable of [false, true])
    for (const staticTrigger of [false, true])
      for (const openBefore of [false, true])
        for (const openAfter of [false, true])
          for (const nestedOpenAfter of [false, true]) {
            const f = { activatable, staticTrigger, openBefore, openAfter, nestedOpenAfter };
            const trigger = staticTrigger || openBefore || openAfter;
            const expected = !activatable || trigger ? 'keep' : nestedOpenAfter ? 'close-when-nested-closes' : 'close';
            assert.equal(overflowClickOutcome(f), expected, JSON.stringify(f));
          }
});

test('sélecteurs de popup : classes d’Ant Design 5 avec le préfixe par défaut', () => {
  const sel = overflowPopupSelectors({ dropdown: 'ant-dropdown', popover: 'ant-popover' });
  assert.equal(sel.trigger, '.ant-dropdown-trigger, [aria-haspopup]:not([aria-haspopup="false"])');
  assert.equal(sel.open, '.ant-dropdown-open, .ant-popover-open');
  // Une infobulle n'est pas un popup d'interaction (survol changé en clic sur mobile).
  assert.equal(sel.open.includes('tooltip'), false);
  assert.equal(sel.trigger.includes('tooltip'), false);
});

test('sélecteurs de popup : suivent un préfixe ConfigProvider personnalisé', () => {
  const sel = overflowPopupSelectors({ dropdown: 'da-dropdown', popover: 'da-popover' });
  assert.equal(sel.open, '.da-dropdown-open, .da-popover-open');
  assert.ok(sel.trigger.startsWith('.da-dropdown-trigger, '));
});

test('éléments activables : bouton, lien, élément de menu', () => {
  assert.equal(OVERFLOW_ACTIVATABLE_SELECTOR, 'button, a, [role="menuitem"]');
});

// Contrat avec la version d'Ant Design INSTALLÉE : le rendu serveur réel des composants montre les
// classes que `overflowPopupSelectors` attend. Si une mise à jour d'antd les change, ce test casse.
test('contrat antd : marques réelles posées sur les déclencheurs', () => {
  const sel = overflowPopupSelectors({ dropdown: 'ant-dropdown', popover: 'ant-popover' });
  const classesOf = (node: Parameters<typeof renderToStaticMarkup>[0]) => {
    // Le rendu serveur d'un popup ouvert avertit que le portail est côté client : bruit écarté.
    const original = console.error;
    console.error = () => undefined;
    try {
      const html = renderToStaticMarkup(node);
      return new Set((/class="([^"]*)"/.exec(html)?.[1] ?? '').split(/\s+/));
    } finally {
      console.error = original;
    }
  };
  const matches = (selector: string, classes: Set<string>) =>
    selector
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.startsWith('.'))
      .some((s) => classes.has(s.slice(1)));
  const menu = { items: [{ key: 'export', label: 'Exporter en DOCX' }] };
  const button = (label: string) => createElement(Button, null, label);

  // Dropdown (bouton « DOCX ») : marque statique, fermé comme ouvert ; classe d'ouverture ensuite.
  const docxClosed = classesOf(createElement(Dropdown, { trigger: ['click'], menu }, button('DOCX')));
  assert.equal(matches(sel.trigger, docxClosed), true);
  assert.equal(matches(sel.open, docxClosed), false);
  const docxOpen = classesOf(createElement(Dropdown, { trigger: ['click'], menu, open: true }, button('DOCX')));
  assert.equal(matches(sel.trigger, docxOpen), true);
  assert.equal(matches(sel.open, docxOpen), true);

  // Popconfirm (bouton « Dépublier ») : AUCUNE marque fermé (ni classe, ni aria-haspopup) ;
  // classe d'ouverture une fois ouvert — d'où la lecture après le rendu.
  const unpublishClosed = classesOf(createElement(Popconfirm, { title: 'Dépublier ?' }, button('Dépublier')));
  assert.equal(matches(sel.trigger, unpublishClosed), false);
  assert.equal(matches(sel.open, unpublishClosed), false);
  assert.equal(
    renderToStaticMarkup(createElement(Popconfirm, { title: 'Dépublier ?' }, button('Dépublier'))).includes('aria-haspopup'),
    false,
  );
  const unpublishOpen = classesOf(createElement(Popconfirm, { title: 'Dépublier ?', open: true }, button('Dépublier')));
  assert.equal(matches(sel.open, unpublishOpen), true);

  // Popover ouvert : même classe que Popconfirm.
  assert.equal(matches(sel.open, classesOf(createElement(Popover, { content: 'x', open: true }, button('P')))), true);

  // Infobulle ouverte : ignorée (un bouton simple coiffé d'une infobulle ferme « Plus »).
  const tip = classesOf(createElement(Tooltip, { title: 'Aide', open: true }, button('Modifier')));
  assert.equal(tip.has('ant-tooltip-open'), true);
  assert.equal(matches(sel.open, tip) || matches(sel.trigger, tip), false);
});

test('fil de page : masqué quand il répète la fin de celui de la barre', () => {
  const bar = ['Administration', 'Paramétrage Courrier', 'Confidentialités'];
  const of = (...labels: string[]) => labels.map((label) => ({ label }));
  assert.equal(breadcrumbRepeatsBar(of('Paramétrage Courrier', 'Confidentialités'), bar), true);
  assert.equal(breadcrumbRepeatsBar(of('Administration', 'Confidentialités'), bar), true);
  assert.equal(breadcrumbRepeatsBar(of(...bar), bar), true);
  // Un autre écran, un ordre différent ou un libellé absent de la barre : le fil informe, il reste.
  assert.equal(breadcrumbRepeatsBar(of('Confidentialités', 'Détail'), bar), false);
  assert.equal(breadcrumbRepeatsBar(of('Courrier', 'Confidentialités'), bar), false);
  assert.equal(breadcrumbRepeatsBar(of('Paramétrage Courrier'), bar), false);
  assert.equal(breadcrumbRepeatsBar([], bar), false);
  assert.equal(breadcrumbRepeatsBar(of('Confidentialités'), []), false);
});

test('fil de page plus court avec un lien : gardé, la barre n’offre pas ce lien', () => {
  const bar = ['Docu-Archives', 'Retrouver', 'Recherche'];
  const lien = [{ label: 'Docu-Archives', href: '/search' }, { label: 'Recherche' }];
  assert.equal(breadcrumbRepeatsBar(lien, bar), false);
});
