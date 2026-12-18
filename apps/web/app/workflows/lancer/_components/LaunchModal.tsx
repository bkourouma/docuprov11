'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, App, Button, Collapse, Input, Modal, Select } from 'antd';
import { useRouter } from 'next/navigation';
import { WF_SUBJECT_TYPES, type WfDefinitionDto } from '@archivage/types';
import { useT } from '../../../i18n/LocaleProvider';
import { createTranslator } from '../../../i18n/translate';
import type { TFunction } from '../../../i18n/types';
import { WorkflowApiError, workflowErrorMessage, workflowsApi } from '../../../lib/workflows-api';
import { newIdempotencyKey } from '../../_lib/format';
import {
  IDEMPOTENCY_KEY_MAX,
  LAUNCH_CONTEXT_EXAMPLE,
  SUBJECT_TYPE_LABELS,
  validateLaunchForm,
  type LaunchFormErrors,
} from '../../_lib/instances-logic';

const frT: TFunction = createTranslator('fr').t;

/** Message d'erreur d'un lancement refusé (clé réutilisée, workflow non publié, objet lié refusé…). */
export function launchErrorMessage(e: unknown, t: TFunction = frT): string {
  if (e instanceof WorkflowApiError) {
    if (e.code === 'IDEMPOTENCY_CONFLICT') {
      return t('Cette clé d’idempotence est déjà utilisée par un autre lanceur. Cliquez sur « Régénérer » pour en obtenir une nouvelle.');
    }
    if (e.code === 'DEFINITION_NOT_PUBLISHED') return t('Ce workflow n’est plus publié : il ne peut pas être lancé.');
    if (e.status === 403 && (!e.message || /^HTTP \d+$/.test(e.message))) {
      return t('Accès refusé : vous ne pouvez pas lancer ce workflow ou utiliser cet objet lié.');
    }
  }
  return workflowErrorMessage(e, t);
}

/**
 * Lancement manuel d'un workflow. La clé d'idempotence est générée à chaque ouverture (modifiable) : rejouer la
 * même clé ne crée pas de doublon. Les erreurs du serveur restent dans la modale, sans perdre la saisie.
 */
export function LaunchModal({ definition, onClose }: { definition: WfDefinitionDto | null; onClose: () => void }) {
  const { t } = useT();
  const { message } = App.useApp();
  const router = useRouter();
  const subjectOptions = useMemo(
    () => WF_SUBJECT_TYPES.map((type) => ({ value: type, label: SUBJECT_TYPE_LABELS[type] ? t(SUBJECT_TYPE_LABELS[type]!) : type })),
    [t],
  );

  const [contextText, setContextText] = useState('');
  const [subjectType, setSubjectType] = useState<string | undefined>();
  const [subjectId, setSubjectId] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState('');
  const [errors, setErrors] = useState<LaunchFormErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // « Options avancées » : fermé par défaut, s'ouvre pour montrer une erreur qui concerne un de ses champs.
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const inFlight = useRef(false); // double clic : le drapeau est posé avant le prochain rendu

  const open = definition !== null;
  const defId = definition?.wfDefinitionId ?? null;

  // Nouvelle ouverture => formulaire vierge et NOUVELLE clé d'idempotence.
  useEffect(() => {
    if (defId === null) return;
    setContextText('');
    setSubjectType(undefined);
    setSubjectId('');
    setIdempotencyKey(newIdempotencyKey());
    setErrors({});
    setServerError(null);
    setAdvancedOpen(false);
  }, [defId]);

  async function submit() {
    if (!definition || inFlight.current) return;
    const v = validateLaunchForm({ contextText, subjectType, subjectId, idempotencyKey }, t);
    setErrors(v.errors);
    setServerError(null);
    if (v.errors.context || v.errors.idempotencyKey) setAdvancedOpen(true);
    if (!v.valid || !v.payload) return;

    inFlight.current = true;
    setBusy(true);
    try {
      const { instance, created } = await workflowsApi.launch({
        definitionId: definition.wfDefinitionId,
        context: v.payload.context,
        subjectType: v.payload.subjectType,
        subjectId: v.payload.subjectId,
        idempotencyKey: v.payload.idempotencyKey,
      });
      if (created) message.success(t('Workflow lancé.'));
      else message.info(t('Une instance existe déjà pour cette clé : la voici.'));
      router.push(`/workflows/instances/${encodeURIComponent(instance.wfInstanceId)}`);
      // On garde `busy` jusqu'à la navigation : pas de second lancement possible entre-temps.
    } catch (e) {
      setServerError(launchErrorMessage(e, t));
      if (e instanceof WorkflowApiError && e.code === 'IDEMPOTENCY_CONFLICT') setAdvancedOpen(true);
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      title={definition ? t('Lancer « {name} »', { name: definition.name }) : t('Lancer un workflow')}
      onCancel={() => {
        if (!busy) onClose();
      }}
      maskClosable={false}
      destroyOnHidden
      width={620}
      footer={[
        <Button key="cancel" onClick={onClose} disabled={busy}>
          {t('Fermer')}
        </Button>,
        <Button key="ok" type="primary" onClick={() => void submit()} loading={busy}>
          {t('Lancer')}
        </Button>,
      ]}
    >
      <div className="wfi-form">
        <fieldset style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
          <legend className="wf-field" style={{ padding: 0 }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--ant-color-text-secondary)' }}>
              {t('Objet lié (facultatif : le type et l’identifiant vont ensemble)')}
            </span>
          </legend>
          <div className="wfi-subject-row">
            <Select
              aria-label={t('Type d’objet lié')}
              allowClear
              placeholder={t('Type')}
              value={subjectType}
              options={subjectOptions}
              onChange={(v: string | undefined) => setSubjectType(v)}
              disabled={busy}
              status={errors.subject ? 'error' : undefined}
            />
            <Input
              aria-label={t('Identifiant de l’objet lié')}
              inputMode="numeric"
              placeholder={t('Identifiant (nombre)')}
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              disabled={busy}
              status={errors.subject ? 'error' : undefined}
              aria-invalid={Boolean(errors.subject)}
              aria-describedby={errors.subject ? 'wfi-subject-err' : undefined}
            />
          </div>
          {errors.subject && (
            <p id="wfi-subject-err" className="wfi-error" role="alert">
              {errors.subject}
            </p>
          )}
        </fieldset>

        <Collapse
          size="small"
          activeKey={advancedOpen ? ['advanced'] : []}
          onChange={(keys) => setAdvancedOpen((Array.isArray(keys) ? keys : [keys]).length > 0)}
          items={[
            {
              key: 'advanced',
              label: t('Options avancées'),
              forceRender: true,
              children: (
                <div className="wfi-form">
                  <div className="wf-field" style={{ minWidth: 0 }}>
                    <label htmlFor="wfi-context">{t('Données de lancement (JSON, facultatif)')}</label>
                    <div className="wfi-mono">
                      <Input.TextArea
                        id="wfi-context"
                        value={contextText}
                        onChange={(e) => setContextText(e.target.value)}
                        rows={5}
                        placeholder={LAUNCH_CONTEXT_EXAMPLE}
                        spellCheck={false}
                        status={errors.context ? 'error' : undefined}
                        aria-invalid={Boolean(errors.context)}
                        aria-describedby={errors.context ? 'wfi-context-err wfi-context-hint' : 'wfi-context-hint'}
                        disabled={busy}
                      />
                    </div>
                    <p id="wfi-context-hint" className="wfi-hint">
                      {t('Un objet JSON de 256 Kio au plus, par exemple {"priorite": "haute"}. Laissez vide s’il n’y a rien à transmettre.')}
                    </p>
                    {errors.context && (
                      <p id="wfi-context-err" className="wfi-error" role="alert">
                        {errors.context}
                      </p>
                    )}
                  </div>

                  <div className="wf-field" style={{ minWidth: 0 }}>
                    <label htmlFor="wfi-key">{t('Clé d’idempotence')}</label>
                    <div className="wfi-key-row">
                      <Input
                        id="wfi-key"
                        value={idempotencyKey}
                        onChange={(e) => setIdempotencyKey(e.target.value)}
                        maxLength={IDEMPOTENCY_KEY_MAX + 20 /* laisse la validation signaler le dépassement */}
                        status={errors.idempotencyKey ? 'error' : undefined}
                        aria-invalid={Boolean(errors.idempotencyKey)}
                        aria-describedby={errors.idempotencyKey ? 'wfi-key-err wfi-key-hint' : 'wfi-key-hint'}
                        disabled={busy}
                      />
                      <Button onClick={() => setIdempotencyKey(newIdempotencyKey())} disabled={busy}>
                        {t('Régénérer')}
                      </Button>
                    </div>
                    <p id="wfi-key-hint" className="wfi-hint">
                      {t(
                        'Rejouer la même clé ne crée pas de doublon : si une instance existe déjà pour cette clé, elle vous est simplement montrée. 1 à 200 caractères.',
                      )}
                    </p>
                    {errors.idempotencyKey && (
                      <p id="wfi-key-err" className="wfi-error" role="alert">
                        {errors.idempotencyKey}
                      </p>
                    )}
                  </div>
                </div>
              ),
            },
          ]}
        />

        <div aria-live="polite">{serverError && <Alert type="error" showIcon message={serverError} />}</div>
      </div>
    </Modal>
  );
}
