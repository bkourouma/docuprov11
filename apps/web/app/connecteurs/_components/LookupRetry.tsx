'use client';

import { Button, Typography } from 'antd';

/**
 * Phrase qui dit qu'une liste de choix n'a pas pu se charger, avec « Réessayer ». Le champ reste
 * utilisable : l'appelant garde la saisie du numéro en repli plutôt que de bloquer le formulaire.
 */
export function LookupRetry({
  subject,
  onRetry,
}: {
  /** Ce qui n'a pas pu être chargé, avec son article : « La liste des groupes ». */
  subject: string;
  onRetry: () => void;
}) {
  return (
    <Typography.Text type="secondary" role="alert">
      {subject} n’a pas pu être chargée : saisissez le numéro à la place.{' '}
      <Button type="link" onClick={onRetry} style={{ padding: 0, height: 'auto' }}>
        Réessayer
      </Button>
    </Typography.Text>
  );
}
