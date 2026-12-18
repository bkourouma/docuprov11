// Garde-fou : `new PrismaClient(` est interdit hors packages/db (le client non étendu contourne le
// cloisonnement par tenant) ; on passe par `createPrismaClient()` de @archivage/db. Seules les
// occurrences de la liste blanche (tests de l'extension) sont permises.
//
// Règle ESLint équivalente : voir eslint.config.mjs (no-restricted-syntax sur la création du client).
import { PRISMA_CLIENT_ALLOWLIST } from './prisma-client.allowlist';
import { diskProvider, listSourceFiles } from './repo-files';
import { findPrismaClientInstantiations } from './sql-scan';

const SCAN_ROOTS = ['apps', 'packages'];
/** Hors périmètre : le paquet qui définit `createPrismaClient` et ses seeds. */
const EXEMPT_PREFIX = 'packages/db/';

function scan(): { files: number; found: { file: string; line: number }[] } {
  const provider = diskProvider();
  const files = listSourceFiles(SCAN_ROOTS).filter((f) => !f.startsWith(EXEMPT_PREFIX));
  const found = files.flatMap((f) => findPrismaClientInstantiations(f, provider.read(f) ?? ''));
  return { files: files.length, found };
}

describe('garde new PrismaClient(', () => {
  const { files, found } = scan();

  it('parcourt un nombre non nul de fichiers, apps/worker compris', () => {
    expect(files).toBeGreaterThan(300);
    expect(listSourceFiles(['apps/worker']).length).toBeGreaterThan(5);
  });

  it('aucune instanciation hors packages/db et hors liste blanche', () => {
    const allowed = new Set(PRISMA_CLIENT_ALLOWLIST.map((e) => e.file));
    expect(found.filter((f) => !allowed.has(f.file)).map((f) => `${f.file}:${f.line}`)).toEqual([]);
  });

  it('la liste blanche est exacte (ni entrée périmée, ni compte différent)', () => {
    const mismatches = PRISMA_CLIENT_ALLOWLIST.filter(
      (e) => found.filter((f) => f.file === e.file).length !== e.count,
    ).map((e) => e.file);
    expect(mismatches).toEqual([]);
    expect(PRISMA_CLIENT_ALLOWLIST.filter((e) => e.reason.trim().length < 20)).toEqual([]);
  });
});

describe('détection de new PrismaClient( (extraits synthétiques)', () => {
  it('voit une instanciation, qualifiée ou non', () => {
    expect(findPrismaClientInstantiations('a.ts', 'const p = new PrismaClient();')).toHaveLength(1);
    expect(
      findPrismaClientInstantiations('a.ts', 'import { Prisma } from "x";\nconst p = new Prisma.PrismaClient({});'),
    ).toHaveLength(1);
    expect(findPrismaClientInstantiations('a.mjs', 'const p = new PrismaClient({ a: 1 });')).toHaveLength(1);
  });

  it('laisse passer le client étendu et les simples mentions', () => {
    expect(findPrismaClientInstantiations('a.ts', 'const p = createPrismaClient();')).toEqual([]);
    expect(findPrismaClientInstantiations('a.ts', '// new PrismaClient()\nconst s = "new PrismaClient()";')).toEqual([]);
    expect(findPrismaClientInstantiations('a.ts', 'const p: PrismaClient = x as PrismaClient;')).toEqual([]);
  });
});
