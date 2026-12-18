'use client';

import type { ReactNode } from 'react';
import { Typography } from 'antd';
import {
  GOVERNANCE_KIND_LABELS,
  GOVERNANCE_PII_ENTITY_LABELS,
  GOVERNANCE_STATUS_LABELS,
  GovernanceKind,
  type GovernanceDuplicateOutput,
  type GovernancePiiEntity,
  type GovernanceProposalView,
  type GovernanceSensitivityReason,
  type GovernanceStatus,
} from '@archivage/types';
import { StateMark } from '../../components/StateMark';
import { DEFAULT_LOCALE, type Locale } from '../../i18n/config';
import { formatDate as formatDateIn, formatDateTime as formatDateTimeIn, formatFileSize, formatPercent } from '../../i18n/format';
import { useT } from '../../i18n/LocaleProvider';
import { createTranslator } from '../../i18n/translate';
import type { TFunction } from '../../i18n/types';
import { icons } from '../../theme/icons';
import { fontSize } from '../../theme/tokens';

const { Text } = Typography;

/** Traduction par défaut : le français (appels sans langue). */
const frenchT: TFunction = createTranslator('fr').t;

/** Libellé lisible d'une raison d'une proposition de sensibilité. */
export function sensitivityReasonLabel(reason: GovernanceSensitivityReason, t: TFunction = frenchT): string {
  switch (reason) {
    case 'pii_email':
      return t('Adresses e-mail détectées');
    case 'pii_phone':
      return t('Numéros de téléphone détectés');
    case 'pii_iban':
      return t('IBAN détectés');
    case 'pii_card':
      return t('Numéros de carte bancaire détectés');
    case 'pii_nir':
      return t('Numéros de sécurité sociale détectés');
    case 'pii_identity':
      return t('Pièces d’identité détectées');
    case 'pii_name':
      return t('Noms de personnes détectés par le modèle');
    case 'keyword_health':
      return t('Vocabulaire lié à la santé');
    case 'keyword_hr':
      return t('Vocabulaire lié aux ressources humaines');
    case 'keyword_legal':
      return t('Vocabulaire juridique ou contentieux');
    case 'keyword_finance':
      return t('Vocabulaire financier sensible');
    case 'keyword_secret':
      return t('Mentions de confidentialité ou de secret');
    case 'ai_moderate':
      return t('Avis du modèle : sensibilité modérée');
    case 'ai_high':
      return t('Avis du modèle : sensibilité élevée');
  }
}

/** Méthode de détection d'un doublon, en toutes lettres. */
export function duplicateMethodLabel(method: GovernanceDuplicateOutput['method'], t: TFunction = frenchT): string {
  switch (method) {
    case 'file_hash':
      return t('empreinte du fichier identique');
    case 'source_hash':
      return t('empreinte de la source identique');
    case 'embedding':
      return t('similarité sémantique');
    case 'title_metadata':
      return t('titre et métadonnées proches');
  }
}

/** Nature d'une proposition (libellé du contrat, traduit). */
export function kindLabel(kind: GovernanceKind, t: TFunction = frenchT): string {
  return t(GOVERNANCE_KIND_LABELS[kind]);
}

/** Statut d'une proposition (libellé du contrat, traduit ; le code numérique, lui, ne change pas). */
export function statusLabel(status: GovernanceStatus, t: TFunction = frenchT): string {
  return t(GOVERNANCE_STATUS_LABELS[status]);
}

/** Famille de données personnelles (libellé du contrat, traduit). */
export function piiEntityLabel(entity: GovernancePiiEntity, t: TFunction = frenchT): string {
  return t(GOVERNANCE_PII_ENTITY_LABELS[entity]);
}

/** Pourcentage entier (0..1 -> « 87 % ») dans la langue ; tiret si inconnu. */
export function percent(value: number | null | undefined, locale: Locale = DEFAULT_LOCALE): string {
  if (value == null || Number.isNaN(value)) return '—';
  return formatPercent(locale, value);
}

export function formatDateTime(iso: string | null | undefined, locale: Locale = DEFAULT_LOCALE): string {
  return formatDateTimeIn(locale, iso) || '—';
}

export function formatDate(iso: string | null | undefined, locale: Locale = DEFAULT_LOCALE): string {
  return formatDateIn(locale, iso) || '—';
}

export function formatBytes(n: number | null | undefined, locale: Locale = DEFAULT_LOCALE): string {
  if (n == null) return '—';
  return formatFileSize(locale, n) || '—';
}

/** Libellé de document : le libellé reçu, sinon le numéro. */
export function docName(id: number | null, label: string | null, t: TFunction = frenchT): string {
  if (label) return label;
  return id != null ? t('Document n° {id}', { id }) : t('Document inconnu');
}

/** Nature d'une proposition : une catégorie sans valeur d'état, donc du texte simple. */
export function KindTag({ kind }: { kind: GovernanceKind }) {
  const { t } = useT();
  return <Text>{kindLabel(kind, t)}</Text>;
}

/**
 * Statut : marque d'état avec son libellé (la couleur ne porte jamais seule le sens). Le rouge
 * est réservé au problème : une proposition rejetée est une décision, pas une erreur.
 */
export function StatusTag({ status }: { status: GovernanceStatus }) {
  const { t } = useT();
  const label = statusLabel(status, t);
  if (status === 1) {
    const Ok = icons.check;
    return (
      <StateMark tone="success" icon={<Ok size={fontSize.base} aria-hidden style={{ flex: 'none' }} />}>
        {label}
      </StateMark>
    );
  }
  return <StateMark tone={status === 0 ? 'info' : 'neutral'}>{label}</StateMark>;
}

/** Libellés d'action selon la nature de la proposition. */
export function validateWording(
  kind: GovernanceKind,
  t: TFunction = frenchT,
): {
  button: string;
  title: string;
  note: string | null;
} {
  switch (kind) {
    case GovernanceKind.DoublonExact:
    case GovernanceKind.QuasiDoublon:
      return {
        button: t('Archiver le doublon'),
        title: t('Archiver ce doublon ?'),
        note: t('Archivage logique : le document n’est pas supprimé.'),
      };
    case GovernanceKind.Sensibilite:
      return {
        button: t('Appliquer le niveau'),
        title: t('Appliquer le niveau de confidentialité proposé ?'),
        note: null,
      };
    default:
      return {
        button: t('Prendre acte'),
        title: t('Prendre acte de cette détection ?'),
        note: t('Aucune modification n’est faite sur le document.'),
      };
  }
}

/** Avertissement affiché pour qu'une action ne soit jamais un effet de bord caché. */
export function directionTag(view: GovernanceProposalView, t: TFunction = frenchT): ReactNode {
  if (view.output.kind !== GovernanceKind.Sensibilite) return null;
  const raise = view.output.direction === 'raise';
  const Glyph = raise ? icons.chevronUp : icons.chevronDown;
  // Un abaissement de confidentialité demande de l'attention (warning) ; une élévation est neutre.
  return (
    <StateMark tone={raise ? 'neutral' : 'warning'} icon={<Glyph size={fontSize.base} aria-hidden style={{ flex: 'none' }} />}>
      {raise ? t('Élévation') : t('Abaissement')}
    </StateMark>
  );
}

/** Détail court d'une proposition, pour la liste. Texte uniquement. */
export function ProposalSummary({ view }: { view: GovernanceProposalView }) {
  const { t, locale, format } = useT();
  const out = view.output;
  if (out.kind === GovernanceKind.DoublonExact || out.kind === GovernanceKind.QuasiDoublon) {
    return (
      <div className="gov-short">
        <Text>{t('Copie de « {name} »', { name: docName(view.originalDocumentId, view.originalDocumentLabel, t) })}</Text>
        <Text type="secondary" style={{ fontSize: fontSize.sm }}>
          {t('{method} · similarité {similarity}', {
            method: duplicateMethodLabel(out.method, t),
            similarity: percent(out.similarity, locale),
          })}
        </Text>
      </div>
    );
  }
  if (out.kind === GovernanceKind.DonneesPersonnelles) {
    return (
      <div className="gov-short">
        {out.findings.map((f) => (
          <Text key={f.entity}>
            {piiEntityLabel(f.entity, t)} ({format.number(f.count)})
          </Text>
        ))}
      </div>
    );
  }
  return (
    <div className="gov-short">
      <Text>
        {t('{current} → {proposed}', {
          current: view.currentConfidentialiteLabel ?? t('Aucun niveau'),
          proposed: view.proposedConfidentialiteLabel ?? t('Niveau proposé'),
        })}
      </Text>
      <span>{directionTag(view, t)}</span>
    </div>
  );
}
