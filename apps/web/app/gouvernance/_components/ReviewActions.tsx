'use client';

import { Button, Popconfirm, Typography } from 'antd';
import { GOVERNANCE_STATUS_LABELS, GovernanceKind, type GovernanceProposalView } from '@archivage/types';
import { icons, iconDefaults } from '../../theme/icons';
import { validateWording } from './labels';

/**
 * Boutons Valider / Rejeter d'une proposition. Visibles seulement pour une proposition en attente.
 * Un abaissement de confidentialité n'est jamais confirmé ici : le bouton ouvre la fenêtre de
 * confirmation explicite (`onAskLowering`). Le rejet est confirmé par l'écran (`onReject`).
 *
 * Dans la liste (`placement="row"`), aucun bouton n'est primaire : l'action primaire de l'écran
 * est « Analyser un document » en en-tête, et les actions de ligne ont une cible de 40 px. Dans
 * le tiroir (`placement="drawer"`), qui ne montre qu'une proposition, la validation est primaire.
 */
export function ReviewActions({
  view,
  busy,
  busyAction = null,
  onValidate,
  onReject,
  onAskLowering,
  placement = 'row',
}: {
  view: GovernanceProposalView;
  busy: boolean;
  /** Action en cours sur cette proposition : le bouton concerné tourne, l'autre est grisé. */
  busyAction?: 'validate' | 'reject' | null;
  onValidate: (view: GovernanceProposalView) => void;
  onReject: (view: GovernanceProposalView) => void;
  onAskLowering: (view: GovernanceProposalView) => void;
  placement?: 'row' | 'drawer';
}) {
  if (view.status !== 0) {
    return (
      <Typography.Text type="secondary">
        {GOVERNANCE_STATUS_LABELS[view.status]}
      </Typography.Text>
    );
  }
  const Ok = icons.check;
  const No = icons.close;
  const wording = validateWording(view.kind);
  const size = placement === 'drawer' ? 'middle' : 'large';
  const type = placement === 'drawer' ? 'primary' : 'default';
  const name = view.documentLabel ?? `document n° ${view.documentId ?? '?'}`;
  const label = `${wording.button} (${name})`;
  // Une action sur la proposition (validation, rejet) grise l'autre ; seule celle en cours tourne.
  const validating = busy && busyAction !== 'reject';
  const rejecting = busy && busyAction === 'reject';
  const validateButton = (
    <Button
      size={size}
      type={type}
      icon={<Ok size={iconDefaults.size} />}
      loading={validating}
      disabled={rejecting}
      aria-label={label}
      onClick={view.requiresLoweringConfirmation ? () => onAskLowering(view) : undefined}
    >
      {wording.button}
    </Button>
  );

  const needsPopconfirm = view.kind !== GovernanceKind.DonneesPersonnelles && !view.requiresLoweringConfirmation;

  return (
    <div className="gov-actions">
      {needsPopconfirm ? (
        <Popconfirm
          title={wording.title}
          description={wording.note ?? undefined}
          okText="Confirmer"
          cancelText="Annuler"
          onConfirm={() => onValidate(view)}
        >
          {validateButton}
        </Popconfirm>
      ) : view.requiresLoweringConfirmation ? (
        validateButton
      ) : (
        <Button
          size={size}
          type={type}
          icon={<Ok size={iconDefaults.size} />}
          loading={validating}
          disabled={rejecting}
          aria-label={label}
          onClick={() => onValidate(view)}
        >
          {wording.button}
        </Button>
      )}
      <Button
        size={size}
        icon={<No size={iconDefaults.size} />}
        loading={rejecting}
        disabled={validating}
        aria-label={`Rejeter la proposition (${name})`}
        onClick={() => onReject(view)}
      >
        Rejeter
      </Button>
    </div>
  );
}
