// Tests des déplacements sans perte du paquet @archivage/storage (dossier, journal, annulation).
// Vivent ici car le paquet storage n'a pas de lanceur de tests propre ; tout se passe dans un dossier temporaire.
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import * as fsp from 'node:fs/promises';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import {
  listTree,
  RelocateIntegrityError,
  relocateLegacyDir,
  relocateLegacyFiles,
  relocateLegacyIncoming,
  sha256File,
  undoRelocations,
  type RelocateJournalEntry,
} from '@archivage/storage';

// Enveloppe de `node:fs/promises` : `rename` et `cp` restent réels sauf quand un test les remplace
// (simulation d'une copie entre volumes).
jest.mock('node:fs/promises', () => {
  const actual = jest.requireActual('node:fs/promises');
  return { ...actual, rename: jest.fn(actual.rename), cp: jest.fn(actual.cp) };
});
const renameMock = fsp.rename as jest.Mock;
const cpMock = fsp.cp as jest.Mock;

let root: string;
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'reprise-storage-'));
});
afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

async function put(path: string, content: string): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, content);
}
const sha = (content: string): string => createHash('sha256').update(content).digest('hex');

describe('relocateLegacyDir', () => {
  it('déplace tout le contenu avec empreintes avant/après et retire l\'ancien dossier vide', async () => {
    await put(join(root, 'collab', '1.bin'), 'AAA');
    await put(join(root, 'collab', 'sous', '2.json'), 'BB');
    const report = await relocateLegacyDir({ from: join(root, 'collab'), to: join(root, '1', 'collab') });

    expect(report).toMatchObject({ sourceExisted: true, moved: 2, deduplicated: 0, conflicts: 0, bytes: 5 });
    expect(await readFile(join(root, '1', 'collab', 'sous', '2.json'), 'utf8')).toBe('BB');
    expect(report.details.map((d) => [d.relativePath, d.sha256Before, d.sha256After])).toEqual([
      ['1.bin', sha('AAA'), sha('AAA')],
      ['sous/2.json', sha('BB'), sha('BB')],
    ]);
    expect(existsSync(join(root, 'collab'))).toBe(false);
  });

  it('ne modifie rien en essai à blanc, et un dossier absent n\'est pas une erreur', async () => {
    await put(join(root, '_branding', 'logo.png'), 'PNG');
    const dry = await relocateLegacyDir({ from: join(root, '_branding'), to: join(root, '1', '_branding'), dryRun: true });
    expect(dry.moved).toBe(1);
    expect(existsSync(join(root, '_branding', 'logo.png'))).toBe(true);
    expect(existsSync(join(root, '1'))).toBe(false);

    const absent = await relocateLegacyDir({ from: join(root, 'nulle-part'), to: join(root, '1', 'nulle-part') });
    expect(absent).toMatchObject({ sourceExisted: false, moved: 0 });
  });

  it('est rejouable : deuxième passage sans effet, et reprise d\'un déplacement partiel', async () => {
    await put(join(root, 'collab', 'a.bin'), 'A');
    await put(join(root, 'collab', 'b.bin'), 'B');
    await put(join(root, '1', 'collab', 'a.bin'), 'A'); // déjà copié avant une interruption
    const first = await relocateLegacyDir({ from: join(root, 'collab'), to: join(root, '1', 'collab') });
    expect(first).toMatchObject({ moved: 1, deduplicated: 1, conflicts: 0 });
    const second = await relocateLegacyDir({ from: join(root, 'collab'), to: join(root, '1', 'collab') });
    expect(second).toMatchObject({ sourceExisted: false, moved: 0, deduplicated: 0, alreadyInPlace: 2 });
  });

  it('signale un conflit sans rien toucher', async () => {
    await put(join(root, 'collab', 'x.bin'), 'ancien');
    await put(join(root, '1', 'collab', 'x.bin'), 'different');
    const report = await relocateLegacyDir({ from: join(root, 'collab'), to: join(root, '1', 'collab') });
    expect(report.conflicts).toBe(1);
    expect(await readFile(join(root, 'collab', 'x.bin'), 'utf8')).toBe('ancien');
    expect(await readFile(join(root, '1', 'collab', 'x.bin'), 'utf8')).toBe('different');
  });

  it('refuse une destination située dans l\'origine', async () => {
    await expect(relocateLegacyDir({ from: join(root, 'a'), to: join(root, 'a', 'b') })).rejects.toThrow(RangeError);
  });
});

describe('relocateLegacyIncoming : copie entre volumes (EXDEV simulé)', () => {
  const exdev = (): NodeJS.ErrnoException => Object.assign(new Error('cross-device link'), { code: 'EXDEV' });
  const realRename = jest.requireActual('node:fs/promises').rename;
  const realCp = jest.requireActual('node:fs/promises').cp;
  afterEach(() => {
    renameMock.mockImplementation(realRename);
    cpMock.mockImplementation(realCp);
  });

  it('copie complète : la source est retirée après contrôle', async () => {
    await put(join(root, '_incoming', '7', 'a.bin'), 'AAA');
    renameMock.mockRejectedValue(exdev());
    await relocateLegacyIncoming({ archivesRoot: root, tenantId: 1 });
    expect(await readFile(join(root, '1', '_incoming', '7', 'a.bin'), 'utf8')).toBe('AAA');
    expect(existsSync(join(root, '_incoming', '7'))).toBe(false);
  });

  it('copie incomplète : la source est conservée et la copie partielle retirée', async () => {
    await put(join(root, '_incoming', '7', 'a.bin'), 'AAA');
    await put(join(root, '_incoming', '7', 'b.bin'), 'BBB');
    renameMock.mockRejectedValue(exdev());
    cpMock.mockImplementation(async (from: string, to: string, opts: unknown) => {
      await realCp(from, to, opts);
      await rm(join(String(to), 'b.bin')); // simule un fichier non copié
    });
    await expect(relocateLegacyIncoming({ archivesRoot: root, tenantId: 1 })).rejects.toBeInstanceOf(RelocateIntegrityError);
    expect(await readFile(join(root, '_incoming', '7', 'b.bin'), 'utf8')).toBe('BBB');
    expect(await readFile(join(root, '_incoming', '7', 'a.bin'), 'utf8')).toBe('AAA');
    expect(existsSync(join(root, '1', '_incoming', '7'))).toBe(false);
  });
});

describe('journal et annulation', () => {
  it('annule des déplacements de fichiers, de dossiers et un dédoublonnage', async () => {
    await put(join(root, '1.pdf'), 'UN');
    await put(join(root, '2.pdf'), 'DEUX');
    await put(join(root, '1', '2.pdf'), 'DEUX'); // doublon identique
    await put(join(root, 'collab', 'c.bin'), 'C');
    await put(join(root, '_incoming', '7', 'p.png'), 'P');
    const journal: RelocateJournalEntry[] = [];
    const onApplied = (entry: RelocateJournalEntry): void => void journal.push(entry);

    await relocateLegacyFiles({ archivesRoot: root, tenantId: 1, files: [{ fileId: 1, extension: '.pdf' }, { fileId: 2, extension: '.pdf' }], onApplied });
    await relocateLegacyDir({ from: join(root, 'collab'), to: join(root, '1', 'collab'), onApplied });
    await relocateLegacyIncoming({ archivesRoot: root, tenantId: 1, onApplied });
    expect(journal.map((e) => `${e.kind}:${e.outcome}`)).toEqual(['file:moved', 'file:deduplicated', 'file:moved', 'dir:moved']);
    expect(existsSync(join(root, '1.pdf'))).toBe(false);

    const undo = await undoRelocations(journal);
    expect(undo).toMatchObject({ restored: 4, failed: [] });
    expect(await readFile(join(root, '1.pdf'), 'utf8')).toBe('UN');
    expect(await readFile(join(root, '2.pdf'), 'utf8')).toBe('DEUX');
    expect(await readFile(join(root, '1', '2.pdf'), 'utf8')).toBe('DEUX'); // la copie identique d'origine reste
    expect(await readFile(join(root, 'collab', 'c.bin'), 'utf8')).toBe('C');
    expect(await readFile(join(root, '_incoming', '7', 'p.png'), 'utf8')).toBe('P');
    expect(existsSync(join(root, '1', '1.pdf'))).toBe(false);
  });

  it('l\'annulation est rejouable et signale un emplacement occupé', async () => {
    await put(join(root, '1', 'f.bin'), 'F');
    const entry: RelocateJournalEntry = { kind: 'file', outcome: 'moved', from: join(root, 'f.bin'), to: join(root, '1', 'f.bin') };
    expect((await undoRelocations([entry])).restored).toBe(1);
    expect((await undoRelocations([entry])).failed).toHaveLength(0); // déjà remis en place
    await put(join(root, '1', 'f.bin'), 'F2');
    const busy = await undoRelocations([entry]);
    expect(busy.failed).toHaveLength(1);
    expect(busy.failed[0]?.reason).toMatch(/occupé/);
  });
});

describe('relocateLegacyFiles : empreintes et volume', () => {
  it('renseigne les empreintes, le volume et respecte shouldVerify', async () => {
    await put(join(root, '1.pdf'), 'AAAA');
    await put(join(root, '2.pdf'), 'BB');
    const report = await relocateLegacyFiles({
      archivesRoot: root,
      tenantId: 1,
      files: [{ fileId: 1, extension: '.pdf' }, { fileId: 2, extension: 'pdf' }],
      shouldVerify: (_index, name) => name === '1.pdf',
    });
    expect(report).toMatchObject({ moved: 2, bytes: 6 });
    expect(report.details[0]).toMatchObject({ sha256Before: sha('AAAA'), sha256After: sha('AAAA'), bytes: 4 });
    expect(report.details[1]?.sha256Before).toBeUndefined();
    expect(await sha256File(join(root, '1', '2.pdf'))).toBe(sha('BB'));
  });

  it('lève RelocateIntegrityError si l\'empreinte change, après avoir journalisé le déplacement', async () => {
    await put(join(root, '1.pdf'), 'AAAA');
    const journal: RelocateJournalEntry[] = [];
    const error = await relocateLegacyFiles({
      archivesRoot: root,
      tenantId: 1,
      files: [{ fileId: 1, extension: '.pdf' }],
      onApplied: async (entry) => {
        journal.push(entry);
        await writeFile(entry.to, 'ALTERE'); // simule une altération entre le déplacement et le contrôle
      },
    }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(RelocateIntegrityError);
    expect(journal).toHaveLength(1);
  });

  it('listTree liste les fichiers triés avec leur taille', async () => {
    await put(join(root, 'd', 'b.txt'), '12');
    await put(join(root, 'd', 'a', 'c.txt'), '123');
    expect(await listTree(join(root, 'd'))).toEqual([
      { relativePath: 'a/c.txt', bytes: 3 },
      { relativePath: 'b.txt', bytes: 2 },
    ]);
    expect(await listTree(join(root, 'absent'))).toEqual([]);
  });
});
