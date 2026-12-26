import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { ConfigProvider, Table } from 'antd';
import { actionsColumnPin } from './table-pin';

/** Position réellement posée par AntD sur la cellule épinglée. */
function pinnedStyle(direction: 'ltr' | 'rtl'): string | undefined {
  const table = createElement(Table, {
    scroll: { x: 'max-content' },
    pagination: false,
    rowKey: 'id',
    dataSource: [{ id: 1 }],
    columns: [
      { title: 'nom', dataIndex: 'id' },
      { title: 'actions', key: 'actions', width: 56, fixed: actionsColumnPin(), render: () => 'x' },
    ],
  });
  const html = renderToString(createElement(ConfigProvider, { direction, children: table }));
  return html.match(/position:sticky;(left|right):0/)?.[1];
}

test('colonne d’actions épinglée côté fin, dans les deux sens de lecture', () => {
  assert.equal(pinnedStyle('ltr'), 'right');
  assert.equal(pinnedStyle('rtl'), 'left');
});

test('vue étroite : aucune colonne épinglée', () => {
  assert.equal(actionsColumnPin(false), undefined);
});
