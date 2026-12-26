import { createDefaultRegistry } from '@archivage/connectors';
import { messages } from '../../i18n/messages';

/** Libellés et aides des types de source : affichés tels quels par le formulaire et la fiche. */
describe('descripteurs de connecteurs — quatre langues', () => {
  const texts = createDefaultRegistry()
    .list()
    .flatMap((def) => [
      def.label,
      def.description,
      ...[...def.configFields, ...def.credentialFields].flatMap((f) => [f.label, f.help]),
    ])
    .filter((s): s is string => !!s);

  it.each(['en', 'es', 'ar'] as const)('chaque texte est traduit en %s', (locale) => {
    const missing = texts.filter((text) => !(messages[text] as Record<string, unknown>)?.[locale]);
    expect(missing).toEqual([]);
  });
});
