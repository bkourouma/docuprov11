import { parseArgs, UsageError } from './args';

const CWD = process.platform === 'win32' ? 'C:\\work' : '/work';

describe('arguments de la reprise', () => {
  it('mode essai à blanc par défaut', () => {
    const args = parseArgs(['--archives-root', 'arch', '--database-url', 'postgresql://x/y'], {}, CWD);
    expect(args.mode).toBe('dry-run');
    expect(args.contentChecksum).toBe(true);
  });

  it('--confirm active l\'exécution', () => {
    const args = parseArgs(['--confirm', '--archives-root', 'arch', '--backup-at', '2026-12-18T09:00:00Z'], { DATABASE_URL: 'postgresql://x/y' }, CWD);
    expect(args.mode).toBe('confirm');
    expect(args.databaseUrl).toBe('postgresql://x/y');
  });

  it('refuse sans racine des archives, sans base désignée, ou avec des options contradictoires', () => {
    expect(() => parseArgs(['--database-url', 'u'], {}, CWD)).toThrow(UsageError);
    expect(() => parseArgs(['--archives-root', 'a'], {}, CWD)).toThrow(/Aucune base désignée/);
    expect(() => parseArgs(['--archives-root', 'a', '--database-url', 'u', '--dry-run', '--confirm'], {}, CWD)).toThrow(/exclusifs/);
    expect(() => parseArgs(['--archives-root', 'a', '--database-url', 'u', '--backup-file', 'f', '--backup-at', 'd'], {}, CWD)).toThrow(UsageError);
  });

  it('refuse une option inconnue, une valeur manquante et un échantillon invalide', () => {
    expect(() => parseArgs(['--archives-root', 'a', '--database-url', 'u', '--vite'], {}, CWD)).toThrow(/inconnue/);
    expect(() => parseArgs(['--archives-root'], {}, CWD)).toThrow(/manquante/);
    expect(() => parseArgs(['--archives-root', 'a', '--database-url', 'u', '--verify-sample', '0'], {}, CWD)).toThrow(UsageError);
  });

  it('n\'invente aucun défaut pour la base : la variable d\'environnement ne vient que de l\'appelant', () => {
    expect(() => parseArgs(['--archives-root', 'a'], {}, CWD)).toThrow(UsageError);
  });
});
