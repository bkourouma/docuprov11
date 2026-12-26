'use client';

import { useEffect, useId, useMemo, useState } from 'react';
import { Alert, Collapse, Input, InputNumber, Radio, Select, Slider } from 'antd';
import { useT } from '../../../../i18n/LocaleProvider';
import { StateMark } from '../../../../components/StateMark';
import {
  WF_KEY_PATTERN,
  WF_TOOL_SIDE_EFFECT_LABELS,
  type WfAgentStepSpec,
} from '@archivage/types';
import type { WfToolCatalogEntry } from '../../../../lib/workflows-api';
import { getAutonomyOptions, autonomyAvailability } from '../../../_lib/autonomy';
import { COST_PER_RUN_MAX, isValidCostPerRun } from '../../../_lib/step-config';
import { AgentGuardrailLinks, EligibilityNote } from './AgentGuardrailLinks';
import { AutonomyBanner } from './AutonomyBanner';
import type { StepGuardrails } from './editor-guardrails';
import { PanelField } from './PanelField';

export interface AgentSpecFieldsProps {
  spec: WfAgentStepSpec;
  readOnly: boolean;
  isLowRisk: boolean;
  hasPassedEval: boolean | null;
  tools: WfToolCatalogEntry[] | null;
  onChange(next: WfAgentStepSpec): void;
  /** Clé de l'étape (lien d'évaluation). */
  stepKey?: string;
  /** Évaluation, outils autorisés et droits ; absent => seulement le sélecteur et son bandeau. */
  guardrails?: StepGuardrails;
}

interface ToolOption {
  value: string;
  label: string;
  disabled: boolean;
  tool?: WfToolCatalogEntry;
}

const toPercent = (v: number) => Math.round(v * 100);

export function AgentSpecFields({
  spec,
  readOnly,
  isLowRisk,
  hasPassedEval,
  tools,
  onChange,
  stepKey,
  guardrails,
}: AgentSpecFieldsProps) {
  const { t, format } = useT();
  const uid = useId();
  const autonomyOptions = useMemo(() => getAutonomyOptions(t), [t]);
  const [toolError, setToolError] = useState<string | null>(null);
  // Un graphe déjà enregistré peut porter un coût hors bornes : on le montre sur le champ, section ouverte.
  const costInvalid = spec.maxCostPerRun !== undefined && !isValidCostPerRun(spec.maxCostPerRun);
  const [advancedOpen, setAdvancedOpen] = useState<string[]>([]);
  useEffect(() => {
    if (costInvalid) setAdvancedOpen(['advanced']);
  }, [costInvalid, stepKey]);
  const availability = autonomyAvailability({ isLowRisk, hasPassedEval }, t);
  const reasonId = `${uid}-autonomy-reason`;
  // En lecture seule, l'état d'évaluation n'est pas chargé : on n'affirme rien sur une version figée.
  const staleAutonomous = spec.autonomy === 'autonome' && !availability.allowed && !readOnly;

  /** Pose ou retire (valeur undefined) un champ facultatif. */
  const setOptional = <K extends 'model' | 'maxSteps' | 'maxCostPerRun'>(key: K, value: WfAgentStepSpec[K]) => {
    const next: WfAgentStepSpec = { ...spec };
    if (value === undefined) delete next[key];
    else next[key] = value;
    onChange(next);
  };

  const catalogKeys = new Set((tools ?? []).map((c) => c.toolKey));
  const toolOptions: ToolOption[] = (tools ?? []).map((c) => ({
    value: c.toolKey,
    label: c.label,
    disabled: !c.isEnabled && !spec.tools.includes(c.toolKey),
    tool: c,
  }));
  // Clés déjà présentes dans le graphe mais absentes du catalogue : on les garde visibles.
  for (const key of spec.tools) {
    if (tools && !catalogKeys.has(key)) toolOptions.push({ value: key, label: t('{key} (hors catalogue)', { key }), disabled: false });
  }

  return (
    <fieldset className="wfp-section" aria-disabled={readOnly || undefined} disabled={readOnly}>
      <legend className="wfp-legend">{t('Agent')}</legend>

      <PanelField label={t('Objectif de l’agent')}>
        {({ controlId, describedBy }) => (
          <Input.TextArea
            id={controlId}
            aria-describedby={describedBy}
            rows={4}
            maxLength={4000}
            showCount
            value={spec.objective}
            disabled={readOnly}
            status={spec.objective.trim() === '' ? 'error' : undefined}
            placeholder={t('Décrivez ce que l’agent doit accomplir.')}
            onChange={(e) => onChange({ ...spec, objective: e.target.value })}
          />
        )}
      </PanelField>

      {tools === null ? (
        <PanelField
          label={t('Outils autorisés')}
          hint={t('Le catalogue d’outils n’est pas encore disponible : saisissez les clés d’outil.')}
          error={toolError}
        >
          {({ controlId, describedBy }) => (
            <Select
              id={controlId}
              aria-describedby={describedBy}
              mode="tags"
              style={{ width: '100%' }}
              tokenSeparators={[',', ' ']}
              open={false}
              value={spec.tools}
              disabled={readOnly}
              placeholder={t('Clé d’outil puis Entrée')}
              onChange={(values: string[]) => {
                const clean: string[] = [];
                let error: string | null = null;
                for (const raw of values) {
                  const v = raw.trim();
                  if (v === '') continue;
                  if (v.length > 100 || !WF_KEY_PATTERN.test(v)) {
                    error = t('« {v} » n’est pas une clé d’outil valide (minuscules, chiffres, _ et ., 100 caractères au plus).', { v });
                  } else if (clean.includes(v)) {
                    error = t('« {v} » est déjà dans la liste.', { v });
                  } else clean.push(v);
                }
                setToolError(error);
                onChange({ ...spec, tools: clean });
              }}
            />
          )}
        </PanelField>
      ) : (
        <PanelField label={t('Outils autorisés')} hint={t('Les outils grisés sont désactivés par l’administration.')}>
          {({ controlId, describedBy }) => (
            <Select
              id={controlId}
              aria-describedby={describedBy}
              mode="multiple"
              style={{ width: '100%' }}
              optionFilterProp="label"
              value={spec.tools}
              disabled={readOnly}
              options={toolOptions}
              placeholder={t('Choisir des outils')}
              optionRender={(option) => {
                const tool = (option.data as { tool?: WfToolCatalogEntry }).tool;
                if (!tool) return <span>{option.label}</span>;
                return (
                  <div className={`wfp-tool${tool.isEnabled ? '' : ' wfp-tool-off'}`}>
                    <span>
                      {tool.label} <span className="wfp-hint">({tool.toolKey})</span>
                    </span>
                    <span className="wfp-hint">{t(WF_TOOL_SIDE_EFFECT_LABELS[tool.sideEffect] ?? 'Effet inconnu')}</span>
                    {tool.isEnabled ? null : <StateMark tone="neutral">{t('Désactivé')}</StateMark>}
                  </div>
                );
              }}
              onChange={(values: string[]) => onChange({ ...spec, tools: values })}
            />
          )}
        </PanelField>
      )}

      <PanelField
        label={t('Seuil de confiance')}
        hint={t('En dessous de ce seuil, une validation humaine est toujours demandée.')}
      >
        {({ controlId, describedBy }) => (
          <div className="wfp-inline">
            <Slider
              style={{ flex: 1, minWidth: 120 }}
              min={0}
              max={1}
              step={0.05}
              value={spec.confidenceThreshold}
              disabled={readOnly}
              tooltip={{ formatter: (v) => format.percent(v ?? 0) }}
              aria-label={t('Seuil de confiance (curseur)')}
              onChange={(v) => onChange({ ...spec, confidenceThreshold: v })}
            />
            <InputNumber
              id={controlId}
              aria-describedby={describedBy}
              min={0}
              max={100}
              step={5}
              precision={0}
              value={toPercent(spec.confidenceThreshold)}
              disabled={readOnly}
              suffix="%"
              style={{ width: 110 }}
              onChange={(v) => {
                if (typeof v === 'number') onChange({ ...spec, confidenceThreshold: Math.min(100, Math.max(0, v)) / 100 });
              }}
            />
          </div>
        )}
      </PanelField>

      <div className="wfp-field" role="radiogroup" aria-labelledby={`${uid}-autonomy`}>
        <span id={`${uid}-autonomy`} className="wfp-label">
          {t('Niveau d’autonomie')}
        </span>
        <Radio.Group
          value={spec.autonomy}
          disabled={readOnly}
          className="wfp-radios"
          onChange={(e) => onChange({ ...spec, autonomy: e.target.value as WfAgentStepSpec['autonomy'] })}
        >
          {autonomyOptions.map((o) => {
            const locked = o.key === 'autonome' && !availability.allowed;
            return (
              <div key={o.key} className="wfp-radio">
                <Radio
                  value={o.key}
                  disabled={locked}
                  aria-describedby={locked ? `${reasonId} ${uid}-d-${o.key}` : `${uid}-d-${o.key}`}
                >
                  {o.label}
                </Radio>
                <div id={`${uid}-d-${o.key}`} className="wfp-hint wfp-radio-desc">
                  {o.description}
                </div>
              </div>
            );
          })}
        </Radio.Group>
        {!availability.allowed ? (
          <div id={reasonId} className="wfp-hint">
            {availability.reason}
          </div>
        ) : null}
        {guardrails && !readOnly && !availability.allowed ? (
          <EligibilityNote guardrails={guardrails} isLowRisk={isLowRisk} />
        ) : null}
        <AutonomyBanner level={spec.autonomy} />
        {staleAutonomous ? (
          <Alert
            type="warning"
            showIcon
            message={t(
              'Cette étape est réglée sur « Autonome » alors que ce n’est plus permis : la publication sera refusée tant qu’un autre niveau n’est pas choisi.',
            )}
          />
        ) : null}
      </div>

      {guardrails && stepKey !== undefined && !readOnly ? (
        <AgentGuardrailLinks stepKey={stepKey} isLowRisk={isLowRisk} guardrails={guardrails} />
      ) : null}

      <Collapse
        ghost
        activeKey={advancedOpen}
        onChange={(keys) => setAdvancedOpen(Array.isArray(keys) ? keys : [keys])}
        items={[
          {
            key: 'advanced',
            label: t('Réglages avancés'),
            children: (
              <div className="wfp-stack">
                <PanelField label={t('Modèle')} hint={t('Laissez vide pour utiliser le modèle par défaut.')}>
                  {({ controlId, describedBy }) => (
                    <Input
                      id={controlId}
                      aria-describedby={describedBy}
                      maxLength={200}
                      value={spec.model ?? ''}
                      disabled={readOnly}
                      onChange={(e) => setOptional('model', e.target.value === '' ? undefined : e.target.value)}
                    />
                  )}
                </PanelField>
                <PanelField label={t('Nombre maximal d’étapes de l’agent')} hint={t('Entre 1 et 50.')}>
                  {({ controlId, describedBy }) => (
                    <InputNumber
                      id={controlId}
                      aria-describedby={describedBy}
                      style={{ width: '100%' }}
                      min={1}
                      max={50}
                      precision={0}
                      value={spec.maxSteps ?? null}
                      disabled={readOnly}
                      onChange={(v) =>
                        setOptional('maxSteps', typeof v === 'number' ? Math.min(50, Math.max(1, Math.round(v))) : undefined)
                      }
                    />
                  )}
                </PanelField>
                <PanelField
                  label={t('Coût maximal par exécution')}
                  hint={t('Zéro ou plus ; vide = aucune limite propre à l’étape.')}
                  error={costInvalid ? t('Indiquez un coût entre 0 et {max}.', { max: format.number(COST_PER_RUN_MAX) }) : null}
                >
                  {({ controlId, describedBy }) => (
                    <InputNumber
                      id={controlId}
                      aria-describedby={describedBy}
                      style={{ width: '100%' }}
                      min={0}
                      step={0.1}
                      value={spec.maxCostPerRun ?? null}
                      aria-invalid={costInvalid || undefined}
                      status={costInvalid ? 'error' : undefined}
                      disabled={readOnly}
                      onChange={(v) => setOptional('maxCostPerRun', typeof v === 'number' ? Math.max(0, v) : undefined)}
                    />
                  )}
                </PanelField>
              </div>
            ),
          },
        ]}
      />
    </fieldset>
  );
}
