'use client';

import type { ReactNode } from 'react';
import { Col, Row, Typography } from 'antd';
import { StatTile } from '../../../components/StatTile';
import { StateMark } from '../../../components/StateMark';
import { fontSize } from '../../../theme/tokens';
import { useT } from '../../../i18n/LocaleProvider';
import type { FileCompteur, FilesResponse, MailScope } from '../lib/api';
import type { IconName } from '../../../theme/icons';
import { InfoTooltip } from '../../../components/InfoTooltip';

/** Au-delà, la précision « plus ancien » prend la marque d'alerte (seuil d'origine). */
const SEUIL_FILE_ANCIENNE_JOURS = 30;

interface Tuile {
  cle: keyof Omit<FilesResponse, 'scope'>;
  label: string;
  icon: IconName;
  href: string;
  /** Précision affichée sous le compteur — sert surtout à lever les ambiguïtés de périmètre. */
  note?: string;
}

const TUILES: Tuile[] = [
  { cle: 'aControler', label: 'À contrôler', icon: 'mail', href: '/courriers/controle' },
  { cle: 'parapheur', label: 'Parapheur', icon: 'validated', href: '/courriers/parapheur' },
  {
    cle: 'validationDirection',
    label: 'Validation Direction',
    icon: 'check',
    href: '/courriers/validation',
  },
  {
    cle: 'decharge',
    label: 'Décharges en attente',
    icon: 'archive',
    href: '/courriers/integration-decharge',
  },
  { cle: 'enCours', label: 'En cours', icon: 'pending', href: '/courriers/suivi' },
];

/**
 * Zone 2 — tour de contrôle. Chaque compteur reprend le `where` réel de son écran (quirks compris)
 * pour réconcilier visuellement : un utilisateur recoupe toujours ces chiffres avec les listes, et
 * un écart inexpliqué ruine la confiance dans tout l'écran.
 *
 * ⚠️ En périmètre global, « À contrôler » et « Parapheur » sont des compteurs **tous services**,
 * alors que les écrans correspondants ne montrent QUE les courriers de l'utilisateur. L'écart est
 * voulu — il est libellé, faute de quoi il passerait pour un bug.
 */
export function ZoneFiles({
  data,
  loading,
  scope,
  failed,
  onRetry,
}: {
  data: FilesResponse | null;
  loading: boolean;
  scope: MailScope;
  failed?: boolean;
  onRetry?: () => void | Promise<void>;
}) {
  const { t, format } = useT();
  const global = scope === 'all';

  const noteDe = (cle: Tuile['cle']): string | undefined => {
    if (!global) return t('Mon périmètre');
    if (cle === 'aControler' || cle === 'parapheur') return t('Tous services');
    return undefined;
  };

  const hint = (c: FileCompteur | undefined, note?: string): ReactNode => {
    // Une file courte mais ancienne est plus alarmante qu'une longue et fraîche : c'est
    // l'information que les badges de menu ne donnent pas.
    const ancien =
      c && c.count > 0 && c.oldestDays !== null
        ? t('plus ancien : {n} j', { n: format.number(c.oldestDays) })
        : null;
    if (!note && !ancien) return undefined;
    const alerte = c !== undefined && (c.oldestDays ?? 0) > SEUIL_FILE_ANCIENNE_JOURS;
    return (
      <>
        {note}
        {note && ancien && ' · '}
        {ancien && (alerte ? <StateMark tone="warning">{ancien}</StateMark> : ancien)}
      </>
    );
  };

  // Un compteur qui n'a pas pu être lu ne s'affiche jamais « 0 » ni « — » : chaque tuile dit
  // « Non chargé » et propose « Réessayer ».
  const echec = Boolean(failed) && !data;

  return (
    <Row gutter={[16, 16]}>
      {TUILES.map((tuile) => {
        const c = data?.[tuile.cle];
        const note = noteDe(tuile.cle);
        return (
          // `flex` plutôt que des breakpoints `span` fixes : les tuiles se répartissent sur toute
          // la largeur quel que soit leur nombre, sans orphelin de fin de ligne ni recalcul manuel
          // si la liste change à nouveau (c'est ce qui a cassé le rendu au retrait des 2 tuiles).
          // `data-testid` : le libellé seul est ambigu (« En cours » figure aussi en synthèse).
          <Col key={tuile.cle} xs={12} sm={8} flex="1 1 180px" data-testid={`tdb-file-${tuile.cle}`}>
            <StatTile
              icon={tuile.icon}
              label={t(tuile.label)}
              value={c ? c.count : null}
              hint={hint(c, note)}
              // Un simple compte : pas de teinte d'état (l'ancienneté se lit dans la précision).
              tone="ink"
              href={tuile.href}
              loading={loading && !data && !echec}
              error={echec}
              onRetry={onRetry}
            />
          </Col>
        );
      })}
    </Row>
  );
}

/** Rappel de périmètre affiché en tête de zone. */
export function MentionPerimetre({ scope }: { scope: MailScope }) {
  const { t } = useT();
  const texte =
    scope === 'all'
      ? t('Périmètre : tous les courriers')
      : scope === 'imputed'
        ? t('Périmètre : les courriers où vous êtes imputé')
        : t('Aucun périmètre de suivi accordé');
  return (
    <InfoTooltip
      title={t("Le périmètre découle de vos permissions de suivi ; il n'est pas modifiable ici.")}
    >
      <Typography.Text type="secondary" style={{ fontSize: fontSize.xs }}>
        {texte}
      </Typography.Text>
    </InfoTooltip>
  );
}
