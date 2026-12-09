'use client';

import { useT } from '../i18n/LocaleProvider';

/**
 * Lien d'évitement : premier élément atteignable au clavier, il n'apparaît qu'au focus et
 * mène au contenu de l'écran (`id="contenu"`, posé par AuthShell).
 */
export function SkipLink() {
  const { t } = useT();
  return (
    <a href="#contenu" className="da-skip-link">
      {t('Aller au contenu')}
    </a>
  );
}
