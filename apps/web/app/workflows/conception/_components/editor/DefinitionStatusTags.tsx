'use client';

import {
  WF_DEFINITION_STATUS_LABELS,
  WF_DEFINITION_VERSION_STATUS_LABELS,
  WfDefinitionStatus,
  WfDefinitionVersionStatus,
} from '@archivage/types';
import { StateMark, type MarkTone } from '../../../../components/StateMark';
import { useT } from '../../../../i18n/LocaleProvider';

// Pastille + libellé : la couleur ne porte jamais seule l'état.
const DEFINITION_TONE: Record<WfDefinitionStatus, MarkTone> = {
  [WfDefinitionStatus.Draft]: 'warning',
  [WfDefinitionStatus.Published]: 'success',
  [WfDefinitionStatus.Archived]: 'neutral',
};

const VERSION_TONE: Record<WfDefinitionVersionStatus, MarkTone> = {
  [WfDefinitionVersionStatus.Draft]: 'warning',
  [WfDefinitionVersionStatus.Published]: 'success',
  [WfDefinitionVersionStatus.Archived]: 'neutral',
};

export function DefinitionStatusTag({ status }: { status: WfDefinitionStatus }) {
  const { t } = useT();
  const label = WF_DEFINITION_STATUS_LABELS[status];
  return <StateMark tone={DEFINITION_TONE[status] ?? 'neutral'}>{label ? t(label) : t('Statut {s}', { s: status })}</StateMark>;
}

export function VersionStatusTag({ status }: { status: WfDefinitionVersionStatus }) {
  const { t } = useT();
  const label = WF_DEFINITION_VERSION_STATUS_LABELS[status];
  return <StateMark tone={VERSION_TONE[status] ?? 'neutral'}>{label ? t(label) : t('Statut {s}', { s: status })}</StateMark>;
}
