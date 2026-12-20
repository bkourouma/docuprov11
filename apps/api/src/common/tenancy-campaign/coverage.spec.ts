// Garde de couverture de la campagne : chaque dossier de `src/modules` doit être classé
// (couvert, exclu avec justification, ou attribué à H5-B / H5-C). Aucun accès base de données.
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { CAMPAIGN_MODULES, CAMPAIGN_MODULES_VERSION } from './campaign-modules.fake';

const MODULES_DIR = join(__dirname, '..', '..', 'modules');
const onDisk = readdirSync(MODULES_DIR).filter((n) => statSync(join(MODULES_DIR, n)).isDirectory());

describe("Campagne d'étanchéité — couverture des modules", () => {
  it('chaque module est classé', () => {
    const unclassified = onDisk.filter((m) => !(m in CAMPAIGN_MODULES));
    expect(unclassified).toEqual([]);
  });

  it("aucune entrée ne désigne un module qui n'existe plus", () => {
    expect(Object.keys(CAMPAIGN_MODULES).filter((m) => !onDisk.includes(m))).toEqual([]);
  });

  it('les modules couverts pointent vers des fichiers de campagne existants', () => {
    const missing: string[] = [];
    for (const [name, entry] of Object.entries(CAMPAIGN_MODULES)) {
      if (entry.state !== 'covered') continue;
      if (entry.specs.length === 0) missing.push(`${name} : aucun fichier`);
      for (const spec of entry.specs) if (!existsSync(join(__dirname, spec))) missing.push(`${name} : ${spec}`);
    }
    expect(missing).toEqual([]);
  });

  it('les exclusions sont justifiées', () => {
    for (const [name, entry] of Object.entries(CAMPAIGN_MODULES)) {
      if (entry.state === 'excluded') expect([name, entry.reason.trim().length > 20]).toEqual([name, true]);
    }
  });

  it('affiche le bilan (couverts / exclus / attribués)', () => {
    const count = (state: string) => Object.values(CAMPAIGN_MODULES).filter((e) => e.state === state).length;
    const assigned = Object.entries(CAMPAIGN_MODULES).filter(([, e]) => e.state === 'assigned');
    console.log(
      `[campagne d'étanchéité] couverture v${CAMPAIGN_MODULES_VERSION} : ${onDisk.length} modules, ` +
        `${count('covered')} couverts, ${count('excluded')} exclus, ${count('assigned')} attribués ` +
        `(${assigned.map(([n, e]) => `${n}:${(e as { to: string }).to}`).join(', ')})`,
    );
    expect(count('covered') + count('excluded') + count('assigned')).toBe(onDisk.length);
    // La campagne est complète : plus aucun module « attribué » en attente.
    expect(assigned.map(([n]) => n)).toEqual([]);
  });
});
