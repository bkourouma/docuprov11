'use client';

import { useEffect, useState } from 'react';
import { Alert, Button, Modal, Popconfirm } from 'antd';
import { GED_GOVERNANCE_ANALYZE_MAX_DOCUMENTS, type GovernanceAnalyzeResponse } from '@archivage/types';
import { DocumentPicker } from '../../components/documents/DocumentPicker';
import { FormField } from '../../components/FieldLabel';
import { useT } from '../../i18n/LocaleProvider';
import { space } from '../../theme/tokens';
import { GovernanceApiError, errorMessage, governanceApi } from '../gouvernance-api';
import { analyzeResultText, tooManyDocumentsMessage } from '../gouvernance-text';
import { icons, iconDefaults } from '../../theme/icons';

const FIELD_ID = 'gov-doc-ids';

export function AnalyzeModal({
  open,
  isAdmin,
  onClose,
  onQueued,
}: {
  open: boolean;
  isAdmin: boolean;
  onClose: () => void;
  /** Appelé après une demande acceptée (la liste sera actualisée par la page). */
  onQueued: () => void;
}) {
  const { t, tn } = useT();
  const [ids, setIds] = useState<number[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<GovernanceAnalyzeResponse | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setIds([]);
      setSubmitted(false);
      setResult(null);
      setFailure(null);
    }
  }, [open]);

  // Le plafond se dit dès qu'il est dépassé ; l'absence de choix, seulement après un envoi.
  const fieldError =
    ids.length > GED_GOVERNANCE_ANALYZE_MAX_DOCUMENTS
      ? tooManyDocumentsMessage(t)
      : submitted && ids.length === 0
        ? t('Choisissez au moins un document.')
        : null;

  const run = async (body: Parameters<typeof governanceApi.analyze>[0]) => {
    setBusy(true);
    setFailure(null);
    setResult(null);
    try {
      const r = await governanceApi.analyze(body);
      setResult(r);
      onQueued();
    } catch (e) {
      setFailure(errorMessage(e instanceof GovernanceApiError ? e : new GovernanceApiError('generic'), 'analyze', t));
    } finally {
      setBusy(false);
    }
  };

  const submit = () => {
    setSubmitted(true);
    if (ids.length === 0 || ids.length > GED_GOVERNANCE_ANALYZE_MAX_DOCUMENTS) return;
    const [first] = ids;
    void run(ids.length === 1 && first !== undefined ? { documentId: first } : { documentIds: ids });
  };

  return (
    <Modal
      open={open}
      title={t('Analyser un document')}
      onCancel={onClose}
      destroyOnHidden
      // Le focus initial va au champ, pas à la fenêtre elle-même.
      afterOpenChange={(isOpen) => {
        if (isOpen) document.getElementById(FIELD_ID)?.focus();
      }}
      footer={[
        <Button key="close" onClick={onClose}>
          {t('Fermer')}
        </Button>,
        isAdmin && (
          <Popconfirm
            key="all"
            title={t('Analyser tout le fonds ?')}
            description={t('Tous les documents archivés seront mis en file d’analyse. Cela peut prendre du temps.')}
            okText={t('Lancer l’analyse')}
            cancelText={t('Annuler')}
            onConfirm={() => void run({ all: true })}
          >
            <Button disabled={busy}>{t('Analyser tout le fonds')}</Button>
          </Popconfirm>
        ),
        <Button
          key="go"
          type="primary"
          icon={<icons.search size={iconDefaults.size} />}
          loading={busy}
          onClick={submit}
        >
          {t('Lancer l’analyse')}
        </Button>,
      ]}
    >
      <FormField
        label={t('Documents à analyser')}
        required
        error={fieldError}
        help={
          ids.length > 0
            ? t('{selected} ({max} au plus).', {
                selected: tn(ids.length, '{count} document choisi', '{count} documents choisis'),
                max: GED_GOVERNANCE_ANALYZE_MAX_DOCUMENTS,
              })
            : t('Cherchez un document par son titre, ou tapez son numéro, puis choisissez-en un ou plusieurs ({max} au plus).', {
                max: GED_GOVERNANCE_ANALYZE_MAX_DOCUMENTS,
              })
        }
      >
        <DocumentPicker
          id={FIELD_ID}
          mode="multiple"
          value={ids}
          onChange={(v) => setIds(v)}
          status={fieldError ? 'error' : undefined}
          disabled={busy}
          autoFocus
          allowDocumentNumber
          disabledSuffix=""
        />
      </FormField>

      <div aria-live="polite" style={{ marginTop: space.lg }}>
        {failure && <Alert type="error" showIcon message={failure} />}
        {result && (
          <Alert
            type="success"
            showIcon
            message={analyzeResultText(result, { t, tn })}
            description={
              <>
                {t('L’analyse s’exécute en arrière-plan : les propositions apparaîtront dans la liste dans quelques instants.')}
                {result.message && <div style={{ marginTop: space.xs }}>{result.message}</div>}
              </>
            }
          />
        )}
      </div>
    </Modal>
  );
}
