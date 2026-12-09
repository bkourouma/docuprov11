'use client';

import { useEffect, useState } from 'react';
import { Alert, Checkbox, Modal } from 'antd';
import type { GovernanceProposalView } from '@archivage/types';
import { useT } from '../../i18n/LocaleProvider';
import { docName } from './labels';

/**
 * Confirmation EXPLICITE d'un abaissement de confidentialité. `onConfirm` (qui enverra
 * `confirmLowering: true`) n'est appelable qu'une fois la case cochée : jamais implicite.
 */
export function LoweringConfirmModal({
  proposal,
  busy,
  onCancel,
  onConfirm,
}: {
  proposal: GovernanceProposalView | null;
  busy: boolean;
  onCancel: () => void;
  onConfirm: (proposal: GovernanceProposalView) => void;
}) {
  const { t } = useT();
  const [checked, setChecked] = useState(false);

  // Case décochée à chaque ouverture : aucune confirmation ne se reporte d'une proposition à l'autre.
  useEffect(() => {
    setChecked(false);
  }, [proposal?.id]);

  return (
    <Modal
      open={proposal !== null}
      title={t('Confirmer l’abaissement de la confidentialité')}
      okText={t('Appliquer l’abaissement')}
      cancelText={t('Annuler')}
      okButtonProps={{ disabled: !checked, danger: true }}
      confirmLoading={busy}
      onCancel={onCancel}
      onOk={() => proposal && checked && onConfirm(proposal)}
      destroyOnHidden
    >
      {proposal && (
        <>
          <Alert
            type="warning"
            showIcon
            style={{ marginBottom: 16 }}
            message={t('Abaissement de la confidentialité')}
            description={t(
              'Le document « {name} » passerait de « {current} » à « {proposed} ». Il serait accessible à davantage de personnes.',
              {
                name: docName(proposal.documentId, proposal.documentLabel, t),
                current: proposal.currentConfidentialiteLabel ?? t('aucun niveau'),
                proposed: proposal.proposedConfidentialiteLabel ?? t('niveau proposé'),
              },
            )}
          />
          <Checkbox checked={checked} onChange={(e) => setChecked(e.target.checked)}>
            {t('Je confirme l’abaissement')}
          </Checkbox>
        </>
      )}
    </Modal>
  );
}
