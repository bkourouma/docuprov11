// Non-régression du garde SQL brut : l'analyse « voit » les infractions sur des extraits
// synthétiques et laisse passer les requêtes correctes.
import { applyAllowlist } from './raw-sql-check';
import type { SqlAllowEntry } from './raw-sql.allowlist';
import { SqlAnalyzer, extractTables, violations, type SourceProvider } from './sql-scan';

const TENANT_TABLES = new Set(['document', 'dossier', 'app_user']);

function provider(files: Record<string, string>): SourceProvider {
  return { read: (f) => files[f] };
}

function scan(files: Record<string, string>, file = 'a.ts') {
  return new SqlAnalyzer(provider(files)).analyzeFile(file, TENANT_TABLES);
}

describe('extractTables', () => {
  it.each([
    ['select * from document d where d.id = ?', ['document']],
    ['select * from public."Dossier" x join document d on d.id = x.id', ['dossier', 'document']],
    ['update dossier set a = 1', ['dossier']],
    ['insert into document (a) values (?)', ['document']],
    ['delete from document where a = 1', ['document']],
    ['truncate table app_user', ['app_user']],
    ['select * from dossier a, document b where a.id = b.id', ['document', 'dossier']],
    ['select extract(epoch from d.created_at) from dossier d', ['dossier']],
    ['select * from dossier for update', ['dossier']],
    ['insert into dossier (a) values (1) on conflict (a) do update set a = 2', ['dossier']],
    ['select * from unnest(?::int[]) as t(id)', []],
  ])('%s', (sql, expected) => {
    expect(extractTables(sql).sort()).toEqual([...expected].sort());
  });
});

describe('analyse du SQL brut', () => {
  it('signale une requête sur table tenant sans helper', () => {
    const units = scan({
      'a.ts': 'async function f(p){ return p.$queryRaw`SELECT d.id FROM document d WHERE d.id = ${1}`; }',
    });
    expect(units).toHaveLength(1);
    expect(violations(units)).toHaveLength(1);
    expect(violations(units)[0]?.tenantTables).toEqual(['document']);
  });

  it('signale aussi les variantes Unsafe, Prisma.sql et les jointures', () => {
    const units = scan({
      'a.ts': [
        "p.$queryRawUnsafe('SELECT * FROM dossier');",
        "p.$executeRawUnsafe('DELETE FROM document WHERE id = 1');",
        'const q = Prisma.sql`SELECT 1 FROM app_user u JOIN document d ON d.user_id = u.id`;',
      ].join('\n'),
    });
    expect(units).toHaveLength(3);
    expect(violations(units)).toHaveLength(3);
  });

  it('accepte sqlTenantFilter dans la requête', () => {
    const units = scan({
      'a.ts': "p.$queryRaw`SELECT d.id FROM document d WHERE ${sqlTenantFilter('d')} AND d.a = ${1}`;",
    });
    expect(units).toHaveLength(1);
    expect(violations(units)).toEqual([]);
  });

  it('accepte une requête enveloppée par withTenantId', () => {
    const units = scan({
      'a.ts':
        'withTenantId((tenantId) => p.$executeRaw`INSERT INTO document (tenant_id, a) VALUES (${tenantId}, ${1})`);',
    });
    expect(violations(units)).toEqual([]);
  });

  it('suit un fragment défini dans une variable, une fonction locale ou un autre module', () => {
    const units = scan({
      'a.ts': [
        "import { scope } from './b';",
        "const filter = Prisma.sql`${sqlTenantFilter('d')}`;",
        'function cond() { return Prisma.sql`${sqlTenantFilter("d")} AND d.a = 1`; }',
        'p.$queryRaw`SELECT 1 FROM document d WHERE ${filter}`;',
        'p.$queryRaw`SELECT 1 FROM document d WHERE ${cond()}`;',
        'p.$queryRaw`SELECT 1 FROM document d WHERE ${scope()}`;',
      ].join('\n'),
      'b.ts': "export function scope() { return Prisma.sql`${sqlTenantFilter('d')}`; }",
    });
    expect(units.filter((u) => u.tables.length > 0)).toHaveLength(3);
    expect(violations(units)).toEqual([]);
  });

  it('signale un fragment qui ne contient pas le helper', () => {
    const units = scan({
      'a.ts': [
        'const filter = Prisma.sql`d.a = 1`;',
        'p.$queryRaw`SELECT 1 FROM document d WHERE ${filter}`;',
      ].join('\n'),
    });
    expect(violations(units)).toHaveLength(1);
  });

  it('suit un tableau de conditions alimenté par push', () => {
    const ok = scan({
      'a.ts': [
        'const conds = [];',
        "conds.push(Prisma.sql`${sqlTenantFilter('d')}`);",
        "p.$queryRaw(Prisma.sql`SELECT 1 FROM document d WHERE ${Prisma.join(conds, ' AND ')}`);",
      ].join('\n'),
    });
    expect(violations(ok)).toEqual([]);
    const ko = scan({
      'a.ts': [
        'const conds = [];',
        'conds.push(Prisma.sql`d.a = 1`);',
        "p.$queryRaw(Prisma.sql`SELECT 1 FROM document d WHERE ${Prisma.join(conds, ' AND ')}`);",
      ].join('\n'),
    });
    expect(violations(ko)).toHaveLength(1);
  });

  it('ignore une table non tenant et un helper qui ne couvre rien d\'autre', () => {
    const units = scan({
      'a.ts': 'p.$queryRaw`SELECT * FROM account WHERE login = ${"x"}`;',
    });
    expect(violations(units)).toEqual([]);
  });

  it('ignore les mots SQL dans les commentaires', () => {
    const units = scan({
      'a.ts': 'p.$queryRaw`SELECT 1 -- from document\n`;',
    });
    expect(violations(units)).toEqual([]);
  });
});

describe('liste blanche', () => {
  const unit = scan({ 'x/legacy.ts': 'p.$queryRaw`SELECT * FROM document WHERE a = 1`;' }, 'x/legacy.ts');
  const entry: SqlAllowEntry = {
    file: 'x/legacy.ts',
    contains: 'from document',
    category: 'platform',
    reason: 'Requête de plateforme justifiée pour le test.',
  };

  it('couvre la requête désignée', () => {
    const verdict = applyAllowlist(violations(unit), [entry]);
    expect(verdict.unlisted).toEqual([]);
    expect(verdict.stale).toEqual([]);
  });

  it('ne couvre pas une autre requête du même fichier', () => {
    const verdict = applyAllowlist(violations(unit), [{ ...entry, contains: 'from dossier' }]);
    expect(verdict.unlisted).toHaveLength(1);
    expect(verdict.stale).toHaveLength(1);
  });

  it('une entrée qui ne correspond plus à rien est périmée, sauf provisoire', () => {
    expect(applyAllowlist([], [entry]).stale).toEqual([entry]);
    expect(applyAllowlist([], [{ ...entry, provisional: true }]).stale).toEqual([]);
  });

  it('une entrée sans justification est signalée', () => {
    expect(applyAllowlist(violations(unit), [{ ...entry, reason: 'ok' }]).unjustified).toHaveLength(1);
  });
});
