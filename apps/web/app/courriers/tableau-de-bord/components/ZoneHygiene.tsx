'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Alert, Button, Card, Skeleton, Typography } from 'antd';
import { useT } from '../../../i18n/LocaleProvider';
import { fontSize } from '../../../theme/tokens';
import { LoadFailure } from '../../../components/LoadFailure';
import type { HygieneIndicateur, HygieneResponse } from '../lib/api';

/**
 * Zone 9 — hygiène des données. Repliée par défaut : elle explique les autres indicateurs plutôt
 * que d'en produire un de plus, et n'a pas à concurrencer les alertes en haut de page.
 *
 * Chaque ligne affiche sa **conséquence** avant son compteur. « 17 courriers sans échéance »
 * n'appelle aucune action ; « 17 courriers qu'aucune relance ne signalera » si.
 */
export function ZoneHygiene({
  data,
  loading,
  failed,
  onRetry,
}: {
  data: HygieneResponse | null;
  loading: boolean;
  failed?: boolean;
  onRetry?: () => void | Promise<void>;
}) {
  const { t, tn, format } = useT();
  const [ouvert, setOuvert] = useState(false);

  const anomalies = data?.indicateurs.filter((i) => i.count > 0) ?? [];
  const total = anomalies.length;

  if (failed && !data) {
    return (
      <LoadFailure
        compact
        title={t('Les points de vigilance n’ont pas pu être chargés')}
        onRetry={onRetry}
      />
    );
  }
  if (loading && !data) return <Skeleton active paragraph={{ rows: 1 }} />;
  if (!data) return null;

  if (total === 0) {
    return (
      <Alert
        type="success"
        showIcon
        message={t('Aucun défaut de saisie ou de paramétrage détecté.')}
      />
    );
  }

  return (
    <Card styles={{ body: { padding: 16 } }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <Typography.Text type="secondary" style={{ fontSize: fontSize.sm }}>
          {tn(
            total,
            '{n} point de vigilance dégrade la fiabilité des indicateurs ci-dessus.',
            '{n} points de vigilance dégradent la fiabilité des indicateurs ci-dessus.',
            { n: format.number(total) },
          )}
        </Typography.Text>
        <Button type="link" onClick={() => setOuvert((v) => !v)}>
          {ouvert ? t('Masquer') : t('Voir le détail')}
        </Button>
      </div>

      {ouvert && (
        <div style={{ marginTop: 12 }}>
          {anomalies.map((i) => (
            <Ligne key={i.cle} indicateur={i} />
          ))}
        </div>
      )}
    </Card>
  );
}

function Ligne({ indicateur }: { indicateur: HygieneIndicateur }) {
  const { t, format } = useT();
  // Libellés et conséquences sont des textes fixes du serveur (français) : traduits à l'affichage,
  // repli sur le texte reçu pour un indicateur que ce dictionnaire ne connaît pas encore.
  const libelle = t(indicateur.label);
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'baseline',
        justifyContent: 'space-between',
        gap: 16,
        padding: '8px 0',
        borderTop: '1px solid var(--ant-color-border-secondary)',
      }}
    >
      <div style={{ minWidth: 0 }}>
        <Typography.Text style={{ fontSize: fontSize.sm }}>
          {indicateur.lien ? <Link href={indicateur.lien}>{libelle}</Link> : libelle}
        </Typography.Text>
        <div>
          <Typography.Text type="secondary" style={{ fontSize: fontSize.xs }}>
            {t(indicateur.consequence)}
          </Typography.Text>
        </div>
      </div>
      <span className="da-mono" style={{ fontSize: fontSize.base, fontWeight: 600, flex: 'none' }}>
        {format.number(indicateur.count)}
      </span>
    </div>
  );
}
