import { NotFoundException } from '@nestjs/common';
import { runWithLocale, t, type Locale } from '../../i18n';
import type { AuthUser } from '../auth/auth.types';
import { z } from 'zod';
import { JointApplierRights } from './appliers/applier-rights';
import { parseStrict } from './appliers/extra/extra-applier.utils';
import { ALL_TEMPLATES } from './templates/data';
import { TemplatesService } from './templates/templates.service';
import { itT } from './test-support/tenant-it';

jest.mock('./eval/aiguilleur.eval', () => jest.requireActual('./templates/test-support/mock-eval').loadEvalOrFake('aiguilleur'), { virtual: true });
jest.mock('./eval/redacteur.eval', () => jest.requireActual('./templates/test-support/mock-eval').loadEvalOrFake('redacteur'), { virtual: true });
jest.mock('./eval/controleur.eval', () => jest.requireActual('./templates/test-support/mock-eval').loadEvalOrFake('controleur'), { virtual: true });
jest.mock('./eval/relanceur.eval', () => jest.requireActual('./templates/test-support/mock-eval').loadEvalOrFake('relanceur'), { virtual: true });

// Chantier i18n API : refus d'application et modèles rendus dans la langue de la requête ; français inchangé.

const LOCALES: Locale[] = ['en', 'es', 'ar'];
const ARABIC = /[؀-ۿ]/;

const validator: AuthUser = { userId: 21, username: 'v', isAdmin: false, userGroupId: 20 };
const launcher: AuthUser = { userId: 11, username: 'l', isAdmin: false, userGroupId: 10 };

function rightsWithoutMenu(): JointApplierRights {
  const db = {
    appUser: {
      findUnique: jest.fn(async () => ({ isAdmin: false, isDisabled: false, role: { isActive: true, isSystem: false, menus: [] } })),
    },
  };
  return new JointApplierRights(validator, launcher, db as never, { readMail: jest.fn(async () => null) });
}

describe('i18n — droits conjoints des applicateurs', () => {
  itT('français inchangé', async () => {
    await expect(rightsWithoutMenu().requireAnyMenu(['/x'], 'imputer un courrier')).rejects.toThrow(
      "Le valideur n'a pas le droit d'imputer un courrier (menu requis absent) : aucune action n'a été appliquée.",
    );
  });

  itT('en anglais, avec rôle et action traduits', async () => {
    const run = runWithLocale('en', () => rightsWithoutMenu().requireAnyMenu(['/x'], 'imputer un courrier'));
    await expect(run).rejects.toThrow(
      'The validator is not allowed to assign a mail (required menu missing): no action was applied.',
    );
  });

  itT.each(LOCALES)('refus du courrier illisible en %s', async (locale) => {
    const run = runWithLocale(locale, () => rightsWithoutMenu().requireMailReadable(5));
    const err = await run.then(
      () => null,
      (e: Error) => e,
    );
    expect(err?.message).toBeTruthy();
    expect(err?.message).not.toContain('introuvable');
    if (locale === 'ar') expect(err?.message).toMatch(ARABIC);
    expect(err?.message).toContain('5');
  });
});

describe('i18n — revalidation des arguments', () => {
  const schema = z.object({ a: z.number() }).strict();
  const message = (locale?: Locale): string => {
    const run = (): string => {
      try {
        parseStrict(schema, { a: 'x', b: 1 }, 'proposer_relance');
      } catch (e) {
        return (e as Error).message;
      }
      return '';
    };
    return locale ? runWithLocale(locale, run) : run();
  };

  itT('français inchangé puis en/es/ar', () => {
    expect(message()).toBe('Action « proposer_relance » refusée : arguments invalides (« a », champ non prévu).');
    expect(message('en')).toBe('Action “proposer_relance” refused: invalid arguments (“a”, unexpected field).');
    expect(message('es')).toContain('argumentos no válidos');
    expect(message('ar')).toMatch(ARABIC);
  });
});

describe('i18n — modèles de workflow', () => {
  const service = new TemplatesService({} as never, {} as never, {} as never);

  itT('français : nom et description inchangés', () => {
    const listed = service.list();
    expect(listed.map((x) => x.name)).toEqual(ALL_TEMPLATES.map((x) => x.name));
    expect(listed.map((x) => x.description)).toEqual(ALL_TEMPLATES.map((x) => x.description));
  });

  itT.each(LOCALES)('chaque nom et chaque description est traduit en %s', (locale) => {
    const listed = runWithLocale(locale, () => service.list());
    listed.forEach((item, index) => {
      const source = ALL_TEMPLATES[index]!;
      expect(item.name).not.toBe(source.name);
      expect(item.description).not.toBe(source.description);
      if (locale === 'ar') expect(item.name).toMatch(ARABIC);
    });
  });

  itT('le graphe instancié n’est pas traduit : le contenu du modèle reste en français', () => {
    const before = JSON.stringify(ALL_TEMPLATES.map((x) => x.graph));
    runWithLocale('en', () => service.list());
    expect(JSON.stringify(ALL_TEMPLATES.map((x) => x.graph))).toBe(before);
  });

  itT('modèle inconnu : 404 traduit par le filtre (clé statique)', async () => {
    const err = await service.instantiate('inconnu', undefined, validator).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(NotFoundException);
    const message = (err as NotFoundException).message;
    expect(message).toBe('Modèle de workflow introuvable.');
    expect(runWithLocale('en', () => t(message))).toBe('Workflow template not found.');
  });
});
