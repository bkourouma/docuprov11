import { runWithLocale, t } from '../../i18n';
import { NOT_ARCHIVED_MESSAGE } from './spaces.service';

/** Refus 409 du rattachement : rendu dans la langue de l'utilisateur. */
describe('espaces — rattachement d’un document non archivé, quatre langues', () => {
  it('garde le texte français', () => {
    expect(runWithLocale('fr', () => t(NOT_ARCHIVED_MESSAGE))).toBe(NOT_ARCHIVED_MESSAGE);
  });

  it.each([
    ['en', 'Only archived (validated) documents can be attached to a space'],
    ['es', 'Solo los documentos archivados (validados) pueden vincularse a un espacio'],
    ['ar', 'لا يمكن أن تُربط بمساحة إلا الوثائق المؤرشفة (المعتمدة)'],
  ] as const)('est traduit en %s', (locale, expected) => {
    expect(runWithLocale(locale, () => t(NOT_ARCHIVED_MESSAGE))).toBe(expected);
  });
});
