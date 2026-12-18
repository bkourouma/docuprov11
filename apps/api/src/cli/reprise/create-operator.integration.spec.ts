// Intégration de create-operator sur PostgreSQL jetable (même variable que la reprise :
// MT_REPRISE_PRE_DATABASE_URL, base d'avant migration ; copie migrée par psql, jamais la base d'origine).
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

import bcrypt from 'bcrypt';

import { createPrismaOperatorStore, runCreateOperator, type CreateOperatorArgs } from './create-operator';

const preUrl = process.env.MT_REPRISE_PRE_DATABASE_URL;
const suite = preUrl ? describe : describe.skip;
const PSQL = process.env.MT_PSQL_PATH ?? 'D:\\Program Files\\PostgreSQL\\18\\bin\\psql.exe';
const MIGRATION = resolve(__dirname, '../../../../../packages/db/prisma/migrations/20261218120000_multi_tenant/migration.sql');
const DB = `operator_${Date.now().toString(36)}`;

function psql(db: string, args: string[], input?: string): string {
  const u = new URL(preUrl as string);
  const r = spawnSync(PSQL, ['-X', '-h', u.hostname, '-p', u.port || '5432', '-U', decodeURIComponent(u.username || 'postgres'), '-d', db, '-tA', '-v', 'ON_ERROR_STOP=1', ...args], { input, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(r.stderr);
  return r.stdout.trim();
}

suite('create-operator — intégration PostgreSQL', () => {
  jest.setTimeout(120_000);
  const url = (): string => { const u = new URL(preUrl as string); u.pathname = `/${DB}`; return u.toString(); };
  const args: CreateOperatorArgs = { mode: 'confirm', login: 'operateur', firstName: 'Exploitant', lastName: 'Plateforme', passwordEnv: 'OP_PWD', databaseUrl: '', help: false };
  const env = { OP_PWD: 'un-mot-de-passe-de-test-12' } as NodeJS.ProcessEnv;

  beforeAll(() => {
    psql('postgres', ['-c', `CREATE DATABASE ${DB} TEMPLATE ${new URL(preUrl as string).pathname.slice(1)}`]);
    psql(DB, ['-1', '-q', '-f', MIGRATION]);
    args.databaseUrl = url();
  });
  afterAll(() => {
    psql('postgres', ['-c', `DROP DATABASE IF EXISTS ${DB} WITH (FORCE)`]);
  });

  it('crée un exploitant sans appartenance, journalise, puis rien à faire ; refuse un compte non exploitant', async () => {
    const store = createPrismaOperatorStore(args.databaseUrl);
    try {
      const preview = await runCreateOperator({ ...args, mode: 'dry-run' }, store, env);
      expect(preview.status).toBe('apercu');
      expect(psql(DB, ['-c', 'SELECT count(*) FROM account'])).toBe('0');

      const created = await runCreateOperator(args, store, env);
      expect(created).toMatchObject({ status: 'cree', exitCode: 0 });
      expect(psql(DB, ['-c', `SELECT is_operator::text || ',' || must_change_pwd::text || ',' || coalesce(email, '-') || ',' || coalesce(contact_email, '-') FROM account WHERE login = 'operateur'`])).toBe('true,true,-,-');
      const hash = psql(DB, ['-c', `SELECT password_hash FROM account WHERE login = 'operateur'`]);
      expect(hash).not.toContain(env.OP_PWD as string);
      expect(await bcrypt.compare(env.OP_PWD as string, hash)).toBe(true);
      expect(bcrypt.getRounds(hash)).toBe(12);
      expect(psql(DB, ['-c', 'SELECT count(*) FROM app_user'])).toBe('0');
      expect(psql(DB, ['-c', `SELECT action || ',' || coalesce(actor_account_id::text, 'null') || ',' || object_type FROM platform_audit`])).toBe('operator.create,null,account');
      expect(psql(DB, ['-c', `SELECT count(*) FROM platform_audit WHERE details::text LIKE '%${env.OP_PWD}%' OR reason LIKE '%${env.OP_PWD}%'`])).toBe('0');

      expect(await runCreateOperator(args, store, env)).toMatchObject({ status: 'rien-a-faire', exitCode: 0 });
      expect(psql(DB, ['-c', 'SELECT count(*) FROM account'])).toBe('1');
      expect(psql(DB, ['-c', 'SELECT count(*) FROM platform_audit'])).toBe('1');

      psql(DB, ['-c', `INSERT INTO account (login, first_name, last_name) VALUES ('dupont', 'A', 'B')`]);
      expect(await runCreateOperator({ ...args, login: 'Dupont' }, store, env)).toMatchObject({ status: 'refuse', exitCode: 2 });
    } finally {
      await store.close();
    }
  });
});
