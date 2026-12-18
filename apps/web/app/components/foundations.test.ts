// Rendu statique des fondations partagées (FormField, LoadFailure, ChartCard, RefLayout).
// Lancer : cd apps/web && npx tsx --test app/components/foundations.test.ts
import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import * as React from 'react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

/** createElement sans contrôle de props : ces tests vérifient le rendu, pas les types. */
const h = (c: unknown, props: Record<string, unknown> | null, ...kids: React.ReactNode[]) =>
  createElement(c as React.ComponentType<Record<string, unknown>>, props, ...kids);

type Mods = {
  FormField: typeof import('./FieldLabel').FormField;
  LoadFailure: typeof import('./LoadFailure').LoadFailure;
  ChartCard: typeof import('../dashboards/components/ChartCard').ChartCard;
  RefLayout: typeof import('./RefLayout').RefLayout;
  NewItemField: typeof import('./RefLayout').NewItemField;
  QueryState: typeof import('./QueryState').QueryState;
};
let m: Mods;
before(async () => {
  (globalThis as { React?: unknown }).React = React;
  m = {
    ...(await import('./FieldLabel')),
    ...(await import('./LoadFailure')),
    ...(await import('../dashboards/components/ChartCard')),
    ...(await import('./RefLayout')),
    ...(await import('./QueryState')),
  } as Mods;
});

test('FormField : label relié au champ, erreur reliée par aria-describedby, astérisque sans teinte d’erreur', () => {
  const html = renderToStaticMarkup(
    h(m.FormField, { label: 'Nom', required: true, help: 'Aide', error: 'Champ obligatoire' }, createElement('input')),
  );
  const forId = /<label[^>]*for="([^"]+)"/.exec(html)?.[1];
  assert.ok(forId, 'label for');
  assert.match(html, new RegExp(`<input[^>]*id="${forId.replace(/[:.]/g, '\\$&')}"`));
  const describedBy = /aria-describedby="([^"]+)"/.exec(html)?.[1] ?? '';
  const errorId = /<div id="([^"]+)" role="alert"/.exec(html)?.[1];
  assert.ok(errorId && describedBy.split(' ').includes(errorId), 'erreur reliée au champ');
  assert.match(html, /aria-invalid="true"/);
  assert.match(html, /aria-required="true"/);
  // L'astérisque est à l'encre secondaire, jamais en rouge.
  const star = /<span aria-hidden="true" style="([^"]*)">\*<\/span>/.exec(html)?.[1] ?? '';
  assert.match(star, /--ant-color-text-secondary/);
  assert.doesNotMatch(star, /error|danger|red/i);
});

test('FormField : Space.Compact étiqueté comme groupe, sans aria-required, obligation dite au lecteur d’écran', async () => {
  const { Space } = await import('antd');
  const html = renderToStaticMarkup(
    h(
      m.FormField,
      { label: 'Plage', required: true },
      h(Space.Compact, null, createElement('input'), createElement('button', null, 'OK')),
    ),
  );
  assert.match(html, /role="group"[^>]*aria-labelledby="/);
  assert.doesNotMatch(html, /<label/);
  assert.doesNotMatch(html, /role="group"[^>]*aria-required/);
  assert.match(html, /da-sr-only[^>]*> \(obligatoire\)/);
});

test('NewItemField : DOM historique <div><label for>libellé *</label>champ</div>', () => {
  const html = renderToStaticMarkup(h(m.NewItemField, { label: 'Code', required: true }, createElement('input')));
  assert.match(html, /^<div><label for="[^"]+" style="[^"]*">Code<span aria-hidden="true"[^>]*>\*<\/span><\/label><input /);
});

test('LoadFailure inline : bandeau annoncé avec Réessayer', () => {
  const html = renderToStaticMarkup(h(m.LoadFailure, { variant: 'inline', onRetry: () => undefined }));
  assert.match(html, /role="alert"/);
  assert.match(html, /actualisation a échoué/);
  assert.match(html, /Réessayer/);
  const noRetry = renderToStaticMarkup(h(m.LoadFailure, { variant: 'inline' }));
  assert.doesNotMatch(noRetry, /Réessayer/);
});

test('ChartCard failed : échec + Réessayer, jamais le texte de vide', () => {
  const html = renderToStaticMarkup(
    h(m.ChartCard, { title: 'Courriers', failed: true, empty: true, onRetry: () => undefined }, createElement('i', null, 'GRAPHIQUE')),
  );
  assert.match(html, /Les données n’ont pas pu être chargées/);
  assert.match(html, /Réessayer/);
  assert.doesNotMatch(html, /Aucune donnée/);
  assert.doesNotMatch(html, /GRAPHIQUE/);
  assert.match(html, /role="group"[^>]*aria-label="Courriers"/);
  const empty = renderToStaticMarkup(h(m.ChartCard, { title: 'Courriers', empty: true }, createElement('i')));
  assert.match(empty, /Aucune donnée/);
});

test('QueryState : un échec n’affiche ni le vide ni le contenu', () => {
  const html = renderToStaticMarkup(
    h(m.QueryState, { error: new Error('x'), empty: true, onRetry: () => undefined, emptyTitle: 'VIDE' }, createElement('i', null, 'CONTENU')),
  );
  assert.match(html, /Le chargement a échoué/);
  assert.match(html, /Réessayer/);
  assert.doesNotMatch(html, /VIDE|CONTENU/);
  const loading = renderToStaticMarkup(h(m.QueryState, { loading: true, empty: true }, createElement('i', null, 'CONTENU')));
  assert.match(loading, /role="status"/);
  assert.doesNotMatch(loading, /Aucun résultat|CONTENU/);
});

test('RefLayout loading : squelette, jamais « Ce référentiel est vide »', () => {
  const html = renderToStaticMarkup(
    h(m.RefLayout, {
      icon: 'archive',
      title: 'Lieux',
      tableTitle: 'Liste',
      table: createElement('i', null, 'TABLEAU'),
      formTitle: 'Nouvel élément',
      renderForm: () => createElement('i', null, 'FORMULAIRE'),
      loading: true,
    }),
  );
  assert.match(html, /role="status"/);
  assert.doesNotMatch(html, /Ce référentiel est vide|TABLEAU/);
  const loaded = renderToStaticMarkup(
    h(m.RefLayout, {
      icon: 'archive',
      title: 'Lieux',
      tableTitle: 'Liste',
      table: createElement('i', null, 'TABLEAU'),
      formTitle: 'Nouvel élément',
      renderForm: () => createElement('i', null, 'FORMULAIRE'),
    }),
  );
  assert.match(loaded, /TABLEAU/);
  assert.doesNotMatch(loaded, /role="status"/);
  assert.match(loaded, /class="[^"]*da-ref-card[^"]*"/);
  assert.doesNotMatch(loaded, /da-flush-card/);
});

test('libellés partagés traduits : statut, confirmation, saisie (en, es)', async () => {
  const { createTranslator } = await import('../i18n/translate');
  const { docStatusLabel } = await import('./StatusBadge');
  const { confirmLabel } = await import('./feedback');
  const { keepEditingLabel } = await import('./abandon-labels');
  const en = createTranslator('en').t;
  const es = createTranslator('es').t;
  assert.equal(docStatusLabel('validated'), 'Validé');
  assert.equal(docStatusLabel('failed', en), 'Failed');
  assert.equal(docStatusLabel('pending', es), 'Por indexar');
  assert.equal(confirmLabel('delete'), 'Supprimer');
  assert.equal(confirmLabel('delete', en), 'Delete');
  assert.equal(confirmLabel('deactivate', es), 'Desactivar');
  assert.equal(keepEditingLabel(en), 'Keep editing');
});
