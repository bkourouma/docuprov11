/**
 * Smoke — garde-fous de l'outillage, sans navigateur : client REST (corps d'un DELETE, rejeu unique
 * après une connexion coupée), Redis des piles seulement, reconnaissance des processus de la copie.
 */
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { expect, test } from '../../fixtures';
import { createApiClient, REPO_ROOT } from '../../support';
import { assertDisposablePostgres, assertLocalHost } from '../../support/env';
import { belongsToRepo } from '../../support/stack/proc';
import { isSharedContainerUrl } from '../../support/stack/redis';

/** Serveur qui coupe les `cuts` premières connexions, puis répond en écho. */
async function echoServer(cuts: number, status = 200) {
  let calls = 0;
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      calls += 1;
      if (calls <= cuts) return void req.socket.resetAndDestroy();
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ method: req.method, body }));
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    calls: () => calls,
    close: () => {
      server.closeAllConnections();
      server.close();
    },
  };
}

for (const { name, cuts, status, calls, result } of [
  {
    name: 'DELETE avec corps, une coupure : rejoué',
    cuts: 1,
    status: 200,
    calls: 2,
    result: '{"ids":[1,2]}',
  },
  {
    name: 'deux coupures : l’erreur remonte',
    cuts: 2,
    status: 200,
    calls: 2,
    result: 'ECONNRESET',
  },
  { name: 'réponse 500 : jamais rejouée', cuts: 0, status: 500, calls: 1, result: '500' },
]) {
  test(`SMK-44 client REST, ${name}`, async () => {
    const server = await echoServer(cuts, status);
    const client = await createApiClient({ apiURL: server.url });
    try {
      const seen = await client
        .del<{ body: string }>('x', { data: { ids: [1, 2] } })
        .then((r) => r.body, String);
      expect(seen).toContain(result);
      expect(server.calls()).toBe(calls);
    } finally {
      await client.dispose();
      server.close();
    }
  });
}

test('SMK-45 seul le Redis des piles E2E peut être vidé', () => {
  expect(isSharedContainerUrl('redis://127.0.0.1:6399/4')).toBe(true);
  for (const url of [
    'redis://127.0.0.1:6379/0',
    'redis://localhost:6399/0',
    'redis://10.0.0.5:6399/0',
  ]) {
    expect(isSharedContainerUrl(url), url).toBe(false);
  }
});

test('SMK-47 le PostgreSQL de la machine (port 5432) est refusé', () => {
  expect(() => assertDisposablePostgres(5432)).toThrow(/E2E_PG_PORT=5432 refusé/);
  for (const host of ['localhost:5432', '127.0.0.1:5432', '[::1]:5432', 'localhost']) {
    expect(() => assertDisposablePostgres(6300, `postgresql://u@${host}/base`), host).toThrow(
      /refusée/,
    );
  }
  assertDisposablePostgres(6300, 'postgresql://u@127.0.0.1:6300/base');
  assertDisposablePostgres(6300, 'postgresql://u@postgres:5432/base', true);
});

test('SMK-48 base et Redis : un hôte local, sauf autorisation explicite pour une CI', () => {
  for (const url of [
    'redis://localhost:6399/0',
    'redis://127.0.0.1:6399/0',
    'redis://[::1]:6399/0',
  ]) {
    expect(() => assertLocalHost('E2E_REDIS_URL', url, false), url).not.toThrow();
  }
  for (const url of [
    'postgresql://u@db.exemple.test:6300/base',
    'postgresql://u@127.0.0.1:6300/base?host=db.exemple.test',
    'redis://10.0.0.5:6399/0',
  ]) {
    expect(() => assertLocalHost('E2E_DATABASE_URL', url, false), url).toThrow(/E2E_ALLOW_REMOTE=1/);
    expect(() => assertLocalHost('E2E_DATABASE_URL', url, true), url).not.toThrow();
  }
});

test('SMK-46 un processus n’est reconnu que dans cette copie de travail exactement', () => {
  expect(belongsToRepo(`node "${REPO_ROOT}\\apps\\api\\dist\\main.js"`)).toBe(true);
  expect(belongsToRepo(`node ${REPO_ROOT}0\\apps\\api\\dist\\main.js`)).toBe(false);
  expect(belongsToRepo(null)).toBe(false);
});
