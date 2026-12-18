'use client';

import { Button, Typography } from 'antd';
import { useT } from '../../i18n/LocaleProvider';

/** Listes de choix dont le chargement peut échouer (une phrase complète par liste). */
export type LookupKind = 'groups' | 'dossiers';

/**
 * Phrase qui dit qu'une liste de choix n'a pas pu se charger, avec « Réessayer ». Le champ reste
 * utilisable : l'appelant garde la saisie du numéro en repli plutôt que de bloquer le formulaire.
 */
export function LookupRetry({ kind, onRetry }: { kind: LookupKind; onRetry: () => void }) {
  const { t } = useT();
  return (
    <Typography.Text type="secondary" role="alert">
      {kind === 'groups'
        ? t('La liste des groupes n’a pas pu être chargée : saisissez le numéro à la place.')
        : t('La liste des dossiers n’a pas pu être chargée : saisissez le numéro à la place.')}{' '}
      <Button type="link" onClick={onRetry} style={{ padding: 0, height: 'auto' }}>
        {t('Réessayer')}
      </Button>
    </Typography.Text>
  );
}
