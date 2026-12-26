'use client';

import { Col, Row, Select, Typography } from 'antd';
import { ChartCard } from '../../../dashboards/components/ChartCard';
import { useT } from '../../../i18n/LocaleProvider';
import { fontSize, space } from '../../../theme/tokens';
import { RepartitionAnneau, RepartitionBarres } from './charts';
import type { RepartitionDimension, RepartitionResponse } from '../lib/api';
import { textDirection } from '../../../components/mail/textDirection';

/**
 * Dimensions proposées (libellés français, traduits à l'affichage). `nature`, `objet` et
 * `confidentialite` restent exploitables en lecture bien que leurs écrans de paramétrage soient
 * masqués : les colonnes sont peuplées à la saisie.
 */
const DIMENSIONS: { value: RepartitionDimension; label: string }[] = [
  { value: 'type', label: 'Type de courrier' },
  { value: 'statut', label: 'Statut' },
  { value: 'correspondant', label: 'Correspondant' },
  { value: 'type_entite', label: "Type d'entité externe" },
  { value: 'service', label: 'Service (Arrivées)' },
  { value: 'nature', label: 'Nature' },
  { value: 'objet', label: 'Objet' },
  { value: 'confidentialite', label: 'Confidentialité' },
  { value: 'type_depart', label: 'Type de départ' },
];

/** Dimensions à faible cardinalité : l'anneau y est lisible ; ailleurs, des barres horizontales. */
const ANNEAU: RepartitionDimension[] = ['type', 'statut', 'confidentialite'];

/** Tranches synthétiques fixées par le serveur (français) : seules avec les énumérations à être traduites. */
const TRANCHES_FIXES = ['Autres', '— Non rattaché —', '— Sans correspondant —', '— Non renseigné —'];

/** Dimensions dont les libellés sont des énumérations métier (valeurs françaises de @archivage/types). */
const DIMENSIONS_ENUM: RepartitionDimension[] = ['type', 'statut'];

export function ZoneRepartition({
  data,
  loading,
  failed,
  onRetry,
  dimension,
  onDimensionChange,
}: {
  data: RepartitionResponse | null;
  loading: boolean;
  /** La lecture de ce widget a échoué : les cartes disent l'échec, jamais « Aucun courrier ». */
  failed?: boolean;
  onRetry?: () => void | Promise<void>;
  dimension: RepartitionDimension;
  onDimensionChange: (d: RepartitionDimension) => void;
}) {
  const { t, tn, format } = useT();
  const vide = !loading && (!data || data.tranches.length === 0);
  const enAnneau = ANNEAU.includes(dimension);

  // Les noms de correspondants, services, objets… sont des données : jamais traduits.
  const libelle = (label: string): string =>
    TRANCHES_FIXES.includes(label) || DIMENSIONS_ENUM.includes(dimension) ? t(label) : label;
  const tranches = (data?.tranches ?? []).map((tr) => ({ ...tr, label: libelle(tr.label) }));

  return (
    <Row gutter={[16, 16]}>
      <Col xs={24} lg={14}>
        <ChartCard
          title={t('Répartition')}
          subtitle={
            data ? (
              <>
                <span className="da-mono">
                  {tn(data.total, '{n} courrier sur la période', '{n} courriers sur la période', {
                    n: format.number(data.total),
                  })}
                </span>
                {data.tranches.some((tr) => tr.label === 'Autres') &&
                  ` · ${t('8 premières valeurs + « Autres »')}`}
              </>
            ) : undefined
          }
          height={260}
          loading={loading && !data}
          failed={failed}
          onRetry={onRetry}
          empty={vide}
          emptyText={t('Aucun courrier sur la période.')}
          extra={
            <Select<RepartitionDimension>
              size="small"
              aria-label={t('Dimension de répartition')}
              style={{ minWidth: 190 }}
              options={DIMENSIONS.map((d) => ({ value: d.value, label: t(d.label) }))}
              value={dimension}
              onChange={onDimensionChange}
            />
          }
        >
          {data &&
            (enAnneau ? (
              <RepartitionAnneau tranches={tranches} />
            ) : (
              <RepartitionBarres tranches={tranches} />
            ))}
        </ChartCard>
      </Col>

      <Col xs={24} lg={10}>
        <ChartCard
          title={t('Détail')}
          subtitle={t(
            'La tranche « non renseignée » est toujours affichée en dernier, jamais fondue dans « Autres ».',
          )}
          height={260}
          loading={loading && !data}
          failed={failed}
          onRetry={onRetry}
          empty={vide}
          emptyText={t('Aucun courrier sur la période.')}
        >
          {/* Pas de plafond ici : le serveur borne déjà la liste (8 valeurs, « Autres », puis la
              tranche non renseignée), et cette dernière doit rester visible. */}
          <div>
            {data?.tranches.map((tr, i) => {
              const part = data.total > 0 ? tr.valeur / data.total : 0;
              const nonRenseigne = tr.label.startsWith('—');
              const nom = tranches[i]?.label ?? tr.label;
              return (
                <div
                  key={tr.label}
                  style={{
                    display: 'flex',
                    alignItems: 'baseline',
                    justifyContent: 'space-between',
                    gap: space.md,
                    padding: `${space.xs}px 0`,
                  }}
                >
                  <Typography.Text
                    ellipsis={{ tooltip: nom }}
                    type={nonRenseigne ? 'secondary' : undefined}
                    // Style et non `dir` : la feuille RTL de Typography l'emporterait sur l'attribut.
                    style={{ fontSize: fontSize.sm, minWidth: 0, direction: textDirection(nom) }}
                  >
                    {nom}
                  </Typography.Text>
                  <span style={{ flex: 'none' }}>
                    <span className="da-mono" style={{ fontSize: fontSize.sm }}>
                      {format.number(tr.valeur)}
                    </span>
                    <Typography.Text
                      type="secondary"
                      style={{ fontSize: fontSize.xs, marginInlineStart: space.sm }}
                    >
                      {format.percent(part)}
                    </Typography.Text>
                  </span>
                </div>
              );
            })}
          </div>
        </ChartCard>
      </Col>
    </Row>
  );
}
