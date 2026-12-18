import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';

import type { ConfigService } from '@nestjs/config';
import { runAsTenant, TenantContextMissingError } from '@archivage/db';
import {
  legacyIncomingDir,
  relocateLegacyFiles,
  relocateLegacyIncoming,
  tenantIncomingDir,
  tenantRootDir,
  TenantFileStore,
} from '@archivage/storage';

import { tenantFileStore } from './tenant-file-store';

// Répertoire temporaire du système : les fichiers de test ne touchent jamais ARCHIVES.
const SCRATCH_ROOT = tmpdir();

let root: string;

beforeEach(async () => {
  root = resolve(await mkdtemp(join(SCRATCH_ROOT, 'tenant-file-store-')));
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

async function put(path: string, content: string): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, content);
}

const textOf = (path: string): Promise<string> => readFile(path, 'utf8');

function isInside(dir: string, path: string): boolean {
  const rel = relative(dir, path);
  return rel !== '' && !rel.startsWith('..') && !isAbsolute(rel);
}

describe('TenantFileStore : cloisonnement par dossier tenant', () => {
  it('écrit sous <root>/<tenant>/<fileId>.pdf et expose read, exists, path et remove', async () => {
    const store = new TenantFileStore(root, 2);
    const data = Buffer.from('%PDF-tenant-2');

    const written = await store.write(10, '.pdf', data);
    const expected = join(root, '2', '10.pdf');

    expect(written).toBe(expected);
    expect(store.path(10, '.pdf')).toBe(expected);
    expect(await textOf(expected)).toBe('%PDF-tenant-2');
    expect(await store.exists(10, '.pdf')).toBe(true);
    expect((await store.read(10, '.pdf')).equals(data)).toBe(true);

    await store.remove(10, '.pdf');
    expect(existsSync(expected)).toBe(false);
    expect(await store.exists(10, '.pdf')).toBe(false);
  });

  it('un autre tenant ne voit pas le fichier et ne peut pas le supprimer', async () => {
    const owner = new TenantFileStore(root, 2);
    await owner.write(10, '.pdf', Buffer.from('secret'));
    const other = new TenantFileStore(root, 3);

    expect(await other.exists(10, '.pdf')).toBe(false);
    await expect(other.read(10, '.pdf')).rejects.toThrow();

    await other.remove(10, '.pdf');
    expect(await owner.exists(10, '.pdf')).toBe(true);
    expect(await textOf(join(root, '2', '10.pdf'))).toBe('secret');
  });
});

describe('TenantFileStore : compatibilité avec l’ancien rangement à plat', () => {
  it('le premier tenant (1) relit un fichier resté à plat ; le tenant 2 ne le voit pas', async () => {
    await put(join(root, '12.pdf'), 'ancien');
    const first = new TenantFileStore(root, 1);
    const other = new TenantFileStore(root, 2);

    expect(first.path(12, '.pdf')).toBe(join(root, '12.pdf'));
    expect(await first.exists(12, '.pdf')).toBe(true);
    expect((await first.read(12, '.pdf')).toString()).toBe('ancien');

    expect(await other.exists(12, '.pdf')).toBe(false);
    await expect(other.read(12, '.pdf')).rejects.toThrow();
    expect(other.path(12, '.pdf')).toBe(join(root, '2', '12.pdf'));
  });

  it('après une écriture du tenant 1, la lecture prend le dossier du tenant ; l’ancien fichier reste intact', async () => {
    await put(join(root, '12.pdf'), 'ancien');
    const first = new TenantFileStore(root, 1);

    const written = await first.write(12, '.pdf', Buffer.from('nouveau'));

    expect(written).toBe(join(root, '1', '12.pdf'));
    expect(first.path(12, '.pdf')).toBe(join(root, '1', '12.pdf'));
    expect((await first.read(12, '.pdf')).toString()).toBe('nouveau');
    expect(await textOf(join(root, '12.pdf'))).toBe('ancien');
  });

  it('remove du tenant 1 retire le fichier du dossier ET l’ancien emplacement', async () => {
    await put(join(root, '12.pdf'), 'ancien');
    const first = new TenantFileStore(root, 1);
    await first.write(12, '.pdf', Buffer.from('nouveau'));

    await first.remove(12, '.pdf');

    expect(existsSync(join(root, '1', '12.pdf'))).toBe(false);
    expect(existsSync(join(root, '12.pdf'))).toBe(false);
    expect(await first.exists(12, '.pdf')).toBe(false);
  });
});

describe('TenantFileStore : validation des entrées et des chemins', () => {
  it.each([0, -1, 1.5, NaN])('rejette le tenantId %p (RangeError)', (tenantId) => {
    expect(() => new TenantFileStore(root, tenantId)).toThrow(RangeError);
    expect(() => tenantRootDir(root, tenantId)).toThrow(RangeError);
  });

  it.each([0, -3, 2.5, NaN])('rejette le fileId %p (RangeError)', async (fileId) => {
    const store = new TenantFileStore(root, 2);
    await expect(store.write(fileId, '.pdf', Buffer.from('x'))).rejects.toThrow(RangeError);
    await expect(store.exists(fileId, '.pdf')).resolves.toBe(false);
    expect(() => store.path(fileId, '.pdf')).toThrow(RangeError);
    // read n'est pas déclaré async : le contrôle est évalué avant la promesse.
    await expect(Promise.resolve().then(() => store.read(fileId, '.pdf'))).rejects.toThrow(RangeError);
  });

  it.each([
    ['/'],
    ['..'],
    ['\\'],
    ['../x'],
    ['a/b'],
    ['..\\x'],
    ['.pdf/..'],
    ['x'.repeat(17)],
  ])('rejette l’extension %p (RangeError) sans écrire hors du dossier tenant', async (extension) => {
    const store = new TenantFileStore(root, 2);
    await expect(store.write(1, extension, Buffer.from('x'))).rejects.toThrow(RangeError);
    // Aucun fichier écrit (le dossier du tenant peut exister vide : write le crée avant validation).
    const tenantDir = join(root, '2');
    const entries = existsSync(tenantDir) ? await readdir(tenantDir) : [];
    expect(entries).toEqual([]);
    expect(existsSync(join(root, '1.pdf'))).toBe(false);
  });

  it('aucun chemin retourné pour un tenant sans ancien rangement ne sort de <root>/<tenant>', async () => {
    const store = new TenantFileStore(root, 2);
    const tenantRoot = join(root, '2');

    for (const [fileId, extension] of [
      [1, '.pdf'],
      [2, ''],
      [3, 'pdf'],
      [4, '.tar'],
    ] as const) {
      const written = await store.write(fileId, extension, Buffer.from('x'));
      expect(isInside(tenantRoot, written)).toBe(true);
      expect(isInside(tenantRoot, store.path(fileId, extension))).toBe(true);
    }
  });
});

describe('chemins de dépôt d’acquisition', () => {
  it('tenantRootDir et tenantIncomingDir donnent les chemins attendus', () => {
    expect(tenantRootDir(root, 3)).toBe(join(root, '3'));
    expect(tenantIncomingDir(root, 3, 5)).toBe(join(root, '3', '_incoming', '5'));
    expect(legacyIncomingDir(root, 5)).toBe(join(root, '_incoming', '5'));
  });

  it.each([0, -1, 1.5, NaN])('rejette le batchId %p (RangeError)', (batchId) => {
    expect(() => tenantIncomingDir(root, 2, batchId)).toThrow(RangeError);
    expect(() => legacyIncomingDir(root, batchId)).toThrow(RangeError);
  });
});

describe('relocateLegacyFiles', () => {
  // Fichiers à plat (ancien rangement) et côté tenant 1 pour chaque issue possible.
  async function seedLegacy(): Promise<void> {
    await put(join(root, '1.pdf'), 'A'); // à déplacer
    await put(join(root, '4.pdf'), 'D'); // doublon identique
    await put(join(root, '1', '4.pdf'), 'D');
    await put(join(root, '5.pdf'), 'E'); // contenu différent : conflit
    await put(join(root, '1', '5.pdf'), 'F');
    await put(join(root, '1', '6.pdf'), 'G'); // déjà en place
    // 7 : absent aux deux endroits
  }

  const refs = [1, 4, 5, 6, 7].map((fileId) => ({ fileId, extension: '.pdf' }));

  it('déplace un fichier à plat vers le dossier du tenant sans perte', async () => {
    await put(join(root, '1.pdf'), 'A');

    const report = await relocateLegacyFiles({
      archivesRoot: root,
      tenantId: 1,
      files: [{ fileId: 1, extension: '.pdf' }],
    });

    expect(report.moved).toBe(1);
    expect(await textOf(join(root, '1', '1.pdf'))).toBe('A');
    expect(existsSync(join(root, '1.pdf'))).toBe(false);
  });

  it('classe chaque issue : moved, already-in-place, missing, deduplicated, conflict', async () => {
    await seedLegacy();

    const report = await relocateLegacyFiles({ archivesRoot: root, tenantId: 1, files: refs });

    expect(report).toMatchObject({
      moved: 1,
      alreadyInPlace: 1,
      missing: 1,
      deduplicated: 1,
      conflicts: 1,
    });
    expect(report.details.map((d) => [d.fileId, d.outcome])).toEqual([
      [1, 'moved'],
      [4, 'deduplicated'],
      [5, 'conflict'],
      [6, 'already-in-place'],
      [7, 'missing'],
    ]);
  });

  it('dédoublonne un fichier identique : l’ancien est retiré, la copie du tenant reste', async () => {
    await seedLegacy();

    await relocateLegacyFiles({ archivesRoot: root, tenantId: 1, files: refs });

    expect(existsSync(join(root, '4.pdf'))).toBe(false);
    expect(await textOf(join(root, '1', '4.pdf'))).toBe('D');
  });

  it('en cas de conflit (contenu différent), les deux fichiers restent intacts', async () => {
    await seedLegacy();

    await relocateLegacyFiles({ archivesRoot: root, tenantId: 1, files: refs });

    expect(await textOf(join(root, '5.pdf'))).toBe('E');
    expect(await textOf(join(root, '1', '5.pdf'))).toBe('F');
  });

  it('dryRun ne modifie rien mais annonce les mêmes issues', async () => {
    await seedLegacy();

    const report = await relocateLegacyFiles({
      archivesRoot: root,
      tenantId: 1,
      files: refs,
      dryRun: true,
    });

    expect(report).toMatchObject({ moved: 1, alreadyInPlace: 1, missing: 1, deduplicated: 1, conflicts: 1 });
    expect(await textOf(join(root, '1.pdf'))).toBe('A');
    expect(existsSync(join(root, '1', '1.pdf'))).toBe(false);
    expect(existsSync(join(root, '4.pdf'))).toBe(true);
    expect(await textOf(join(root, '5.pdf'))).toBe('E');
  });

  it('dryRun ne crée même pas le dossier du tenant', async () => {
    await put(join(root, '1.pdf'), 'A');

    await relocateLegacyFiles({
      archivesRoot: root,
      tenantId: 1,
      files: [{ fileId: 1, extension: '.pdf' }],
      dryRun: true,
    });

    expect(existsSync(join(root, '1'))).toBe(false);
  });

  it('est rejouable : un second passage ne déplace rien et ne retouche pas le conflit', async () => {
    await seedLegacy();
    await relocateLegacyFiles({ archivesRoot: root, tenantId: 1, files: refs });

    const second = await relocateLegacyFiles({ archivesRoot: root, tenantId: 1, files: refs });

    expect(second).toMatchObject({ moved: 0, deduplicated: 0, alreadyInPlace: 3, missing: 1, conflicts: 1 });
    expect(await textOf(join(root, '1', '1.pdf'))).toBe('A');
    expect(await textOf(join(root, '5.pdf'))).toBe('E');
  });
});

describe('relocateLegacyIncoming', () => {
  it('déplace <root>/_incoming/5 vers <root>/1/_incoming/5 et renvoie le lot', async () => {
    await put(join(root, '_incoming', '5', 'scan.pdf'), 'lot5');

    const moved = await relocateLegacyIncoming({ archivesRoot: root, tenantId: 1 });

    expect(moved).toEqual([5]);
    expect(await textOf(join(root, '1', '_incoming', '5', 'scan.pdf'))).toBe('lot5');
    expect(existsSync(join(root, '_incoming', '5'))).toBe(false);
  });

  it('ignore les entrées non numériques et les fichiers', async () => {
    await put(join(root, '_incoming', '5', 'a.pdf'), 'x');
    await mkdir(join(root, '_incoming', 'abc'), { recursive: true });
    await put(join(root, '_incoming', 'notes.txt'), 'pas un lot');
    await put(join(root, '_incoming', '9'), 'fichier, pas un dossier');

    const moved = await relocateLegacyIncoming({ archivesRoot: root, tenantId: 1 });

    expect(moved).toEqual([5]);
    expect(existsSync(join(root, '_incoming', 'abc'))).toBe(true);
    expect(existsSync(join(root, '_incoming', 'notes.txt'))).toBe(true);
    expect(existsSync(join(root, '_incoming', '9'))).toBe(true);
    expect(existsSync(join(root, '1', '_incoming', '9'))).toBe(false);
  });

  it('ne remplace pas un dossier de lot déjà présent côté tenant', async () => {
    await put(join(root, '_incoming', '6', 'ancien.pdf'), 'legacy');
    await put(join(root, '1', '_incoming', '6', 'deja.pdf'), 'tenant');

    const moved = await relocateLegacyIncoming({ archivesRoot: root, tenantId: 1 });

    expect(moved).toEqual([]);
    expect(await textOf(join(root, '1', '_incoming', '6', 'deja.pdf'))).toBe('tenant');
    expect(await textOf(join(root, '_incoming', '6', 'ancien.pdf'))).toBe('legacy');
  });

  it('dryRun renvoie le lot sans rien déplacer', async () => {
    await put(join(root, '_incoming', '8', 'a.pdf'), 'x');

    const moved = await relocateLegacyIncoming({ archivesRoot: root, tenantId: 1, dryRun: true });

    expect(moved).toEqual([8]);
    expect(existsSync(join(root, '_incoming', '8', 'a.pdf'))).toBe(true);
    expect(existsSync(join(root, '1'))).toBe(false);
  });

  it('renvoie une liste vide quand il n’existe aucun dépôt à plat', async () => {
    expect(await relocateLegacyIncoming({ archivesRoot: root, tenantId: 1 })).toEqual([]);
  });
});

describe('tenantFileStore(config) : fabrique liée au contexte tenant de la requête', () => {
  const configFor = (archivesRoot: string) => {
    const getOrThrow = jest.fn((key: string) => {
      if (key !== 'ARCHIVES_PATH') throw new Error(`clé inattendue : ${key}`);
      return archivesRoot;
    });
    return { config: { getOrThrow } as unknown as ConfigService, getOrThrow };
  };

  it('hors contexte tenant, lève TenantContextMissingError', () => {
    const { config } = configFor(root);
    expect(() => tenantFileStore(config)).toThrow(TenantContextMissingError);
  });

  it('sous runAsTenant(2), le store écrit sous <root>/2', async () => {
    const { config, getOrThrow } = configFor(root);

    const store = runAsTenant(2, () => tenantFileStore(config));
    const written = await store.write(42, '.pdf', Buffer.from('dans le tenant 2'));

    expect(getOrThrow).toHaveBeenCalledWith('ARCHIVES_PATH');
    expect(written).toBe(join(root, '2', '42.pdf'));
    expect(await textOf(join(root, '2', '42.pdf'))).toBe('dans le tenant 2');
    expect(existsSync(join(root, '42.pdf'))).toBe(false);
  });
});
