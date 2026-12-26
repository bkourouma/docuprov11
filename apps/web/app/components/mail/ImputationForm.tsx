'use client';

import { Button, Col, DatePicker, Input, Row, Select, Space } from 'antd';
import { FormField } from '../FieldLabel';
import { LoadFailure } from '../LoadFailure';
import { space } from '../../theme/tokens';
import { useT } from '../../i18n/LocaleProvider';
import { personName } from './mailFormat';
import { imputationDeadline } from './imputationDeadline';
import type { useMailWorkflow } from './useMailWorkflow';

/**
 * Formulaire d'imputation d'un courrier (§08), branché sur l'état de `useMailWorkflow`. Partagé
 * par la fiche pleine page (`layout="wide"`, deux colonnes) et la popup `MailViewer`
 * (`layout="stack"`, une seule colonne).
 *
 * Ordre des champs : Rôle, Imputer à, Type d'imputation, Échéance, Instructions. `idPrefix`
 * préfixe les identifiants (`{idPrefix}-role`, `-actors`, `-type`, `-deadline`, `-instructions`)
 * pour que deux formulaires ne se partagent jamais un même `id`.
 *
 * La saisie n'est vidée que par « Annuler » ou après un succès (c'est le hook qui le garantit) :
 * un échec d'enregistrement la conserve pour réessayer.
 */
export function ImputationForm({
  wf,
  idPrefix,
  layout = 'wide',
  showTime = false,
}: {
  wf: ReturnType<typeof useMailWorkflow>;
  idPrefix: string;
  layout?: 'wide' | 'stack';
  /** Saisie de l’heure de l’échéance (popup) ; faux : jour seul, calé en fin de journée. */
  showTime?: boolean;
}) {
  const { t } = useT();
  const {
    roles,
    types,
    roleActors,
    impRole,
    setImpRole,
    impActors,
    setImpActors,
    impType,
    setImpType,
    impInstr,
    setImpInstr,
    impDeadline,
    setImpDeadline,
    busy,
    submitInputation,
    setImpOpen,
    lookupsFailed,
    reloadLookups,
  } = wf;

  const cancel = () => {
    setImpOpen(false);
    setImpRole(null);
    setImpActors([]);
  };

  // Les listes de choix n'ont pas pu se charger : le formulaire serait inutilisable sans un mot.
  if (lookupsFailed) {
    return (
      <div style={{ marginBottom: space.lg }}>
        <LoadFailure
          compact
          title={t('Les listes de choix n’ont pas pu être chargées')}
          onRetry={reloadLookups}
        />
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <Button onClick={cancel}>{t('Annuler')}</Button>
        </div>
      </div>
    );
  }

  const canSubmit = impActors.length > 0 && impType != null;
  const helpId = `${idPrefix}-submit-help`;

  const role = (
    <FormField label={t('Rôle')} required>
      <Select
        id={`${idPrefix}-role`}
        autoFocus
        style={{ width: '100%' }}
        showSearch
        optionFilterProp="label"
        placeholder={t('Sélectionner un rôle')}
        value={impRole ?? undefined}
        onChange={(v) => {
          setImpRole(v as number);
          setImpActors([]);
        }}
        options={roles.map((r) => ({ value: r.roleId, label: r.label }))}
      />
    </FormField>
  );

  const actors = (
    <FormField label={t('Imputer à')} required>
      <Select
        id={`${idPrefix}-actors`}
        style={{ width: '100%' }}
        mode="multiple"
        showSearch
        optionFilterProp="label"
        placeholder={
          impRole == null ? t('Choisissez d’abord un rôle') : t('Un ou plusieurs destinataires')
        }
        disabled={impRole == null}
        value={impActors}
        onChange={(v) => setImpActors(v as number[])}
        options={roleActors.map((a) => ({
          value: a.userGroupId,
          label: personName(a.label),
        }))}
        notFoundContent={
          impRole != null && roleActors.length === 0
            ? t('Aucun utilisateur actif ne porte ce rôle')
            : undefined
        }
      />
    </FormField>
  );

  const type = (
    <FormField label={t('Type d’imputation')} required>
      <Select
        id={`${idPrefix}-type`}
        style={{ width: '100%' }}
        showSearch
        optionFilterProp="label"
        placeholder={t('Sélectionner un type')}
        value={impType ?? undefined}
        onChange={(v) => setImpType(v as number)}
        options={types.map((it) => ({
          value: it.mailInputationTypeId,
          label: it.label,
        }))}
      />
    </FormField>
  );

  // Échéance à la journée : l'heure n'apportait rien. La valeur est calée sur la fin du jour
  // choisi, faute de quoi une échéance au 25/07 (stockée 00:00) serait « dépassée » dès le matin.
  const deadline = (
    <FormField label={t('Échéance')} optional>
      <DatePicker
        id={`${idPrefix}-deadline`}
        style={{ width: '100%' }}
        showTime={showTime}
        format={showTime ? 'DD/MM/YYYY HH:mm' : 'DD/MM/YYYY'}
        placeholder={showTime ? t('JJ/MM/AAAA HH:mm') : t('JJ/MM/AAAA')}
        value={impDeadline}
        onChange={(d) => setImpDeadline(d ? imputationDeadline(d, showTime) : null)}
      />
    </FormField>
  );

  const instructions = (
    <FormField label={t('Instructions')} optional>
      <Input.TextArea
        id={`${idPrefix}-instructions`}
        rows={2}
        placeholder={t('Consignes de traitement à l’attention du destinataire')}
        value={impInstr}
        onChange={(e) => setImpInstr(e.target.value)}
      />
    </FormField>
  );

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: space.md,
        width: '100%',
        marginBottom: space.lg,
      }}
    >
      {layout === 'wide' ? (
        <>
          <Row gutter={[space.md, space.md]}>
            <Col xs={24} sm={12}>
              {role}
            </Col>
            <Col xs={24} sm={12}>
              {actors}
            </Col>
          </Row>
          <Row gutter={[space.md, space.md]}>
            <Col xs={24} sm={12}>
              {type}
            </Col>
            <Col xs={24} sm={12}>
              {deadline}
            </Col>
          </Row>
        </>
      ) : (
        <>
          {role}
          {actors}
          {type}
          {deadline}
        </>
      )}
      {instructions}
      <Space size={space.md} wrap align="center">
        <Button
          type="primary"
          loading={busy === 'imputer'}
          disabled={!canSubmit}
          aria-describedby={canSubmit ? undefined : helpId}
          onClick={() => void submitInputation()}
        >
          {t('Imputer')}
        </Button>
        <Button onClick={cancel}>{t('Annuler')}</Button>
        {!canSubmit && (
          <span id={helpId} style={{ color: 'var(--ant-color-text-secondary)' }}>
            {t('Choisissez un rôle, au moins un destinataire et un type.')}
          </span>
        )}
      </Space>
    </div>
  );
}
