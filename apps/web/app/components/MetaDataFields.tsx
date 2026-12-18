'use client';

import { Col, DatePicker, InputNumber, Input, Row, Select, Switch } from 'antd';
import dayjs from 'dayjs';
import { MetaDataType, type MetaDataField, type MetaDataValue } from '../lib/archives';
import { filterByLabel } from '../lib/filters';
import { useT } from '../i18n/LocaleProvider';
import { FormField } from './FieldLabel';

/** Valeurs du formulaire, indexées par métadonnée (l'ordre d'affichage vient de `fields`). */
export type MetaValues = Record<number, MetaDataValue>;

/** Valeur d'un champ prête à afficher : une chaîne, quelle que soit la nature du champ. */
function textOf(values: MetaValues, metaDataId: number): string {
  return values[metaDataId]?.value ?? '';
}

/**
 * Formulaire dynamique des métadonnées d'un type de document (§7/§8) : un champ par métadonnée
 * rattachée au type, rendu selon son `dataType`.
 *
 * Le même composant sert à l'indexation COMMUNE (valeurs poussées ensuite sur tout le lot) et à
 * l'indexation d'UN document : il ne connaît que des couples champ/valeur, jamais le lot.
 * Les valeurs transitent en texte (contrat de `document_metadata_value`) ; seules les listes
 * portent une clé étrangère.
 */
export function MetaDataFields({
  fields,
  values,
  onChange,
  size,
  errors,
  requiredIds,
}: {
  fields: MetaDataField[];
  values: MetaValues;
  onChange: (metaDataId: number, value: MetaDataValue) => void;
  size?: 'small' | 'middle';
  /** Message d'erreur par métadonnée (clé : `metaDataId`), écrit sous le champ concerné. */
  errors?: Record<number, string>;
  /** Métadonnées obligatoires (astérisque et `aria-required`) ; le modèle de champ ne porte pas encore l'information. */
  requiredIds?: readonly number[];
}) {
  const { t } = useT();
  if (fields.length === 0) return null;

  return (
    <Row gutter={[12, 12]}>
      {fields.map((f) => {
        const set = (v: Omit<MetaDataValue, 'metaDataId'>) =>
          onChange(f.metaDataId, { metaDataId: f.metaDataId, ...v });
        // Un texte long occupe toute la largeur ; les autres se rangent deux par ligne.
        const span = f.dataType === MetaDataType.TexteLong ? 24 : 12;

        return (
          <Col xs={24} sm={span} key={f.metaDataId}>
            <FormField
              label={f.label}
              required={requiredIds?.includes(f.metaDataId)}
              error={errors?.[f.metaDataId]}
            >
              {f.dataType === MetaDataType.Liste ? (
                <Select
                  size={size}
                  style={{ width: '100%' }}
                  value={values[f.metaDataId]?.metaDataListItemId ?? undefined}
                  onChange={(v) => set({ metaDataListItemId: (v as number) ?? null, value: null })}
                  options={f.options.map((o) => ({ value: o.metaDataListItemId, label: o.label }))}
                  allowClear
                  showSearch
                  filterOption={filterByLabel}
                  placeholder={t('Sélectionner')}
                />
              ) : f.dataType === MetaDataType.Date ? (
                <DatePicker
                  size={size}
                  style={{ width: '100%' }}
                  format="DD/MM/YYYY"
                  placeholder={t('JJ/MM/AAAA')}
                  value={textOf(values, f.metaDataId) ? dayjs(textOf(values, f.metaDataId)) : null}
                  onChange={(d) => set({ value: d ? d.format('YYYY-MM-DD') : null })}
                />
              ) : f.dataType === MetaDataType.Entier ? (
                <InputNumber
                  size={size}
                  style={{ width: '100%' }}
                  precision={0}
                  value={
                    textOf(values, f.metaDataId) === ''
                      ? null
                      : Number(textOf(values, f.metaDataId))
                  }
                  onChange={(v) => set({ value: v == null ? null : String(v) })}
                  placeholder={t('Nombre entier')}
                />
              ) : f.dataType === MetaDataType.Booleen ? (
                // Centré sur la hauteur d'un champ de saisie par des marges (et non par un conteneur,
                // pour que `FormField` pose l'identifiant sur l'interrupteur lui-même) : sans cela,
                // l'interrupteur remonte et désaligne toute la ligne dès qu'il voisine un Input.
                <Switch
                  size="small"
                  style={{ display: 'block', marginBlock: size === 'small' ? 4 : 8 }}
                  checked={textOf(values, f.metaDataId) === 'true'}
                  onChange={(checked) => set({ value: checked ? 'true' : 'false' })}
                  checkedChildren={t('Oui')}
                  unCheckedChildren={t('Non')}
                />
              ) : f.dataType === MetaDataType.TexteLong ? (
                <Input.TextArea
                  size={size}
                  rows={2}
                  value={textOf(values, f.metaDataId)}
                  onChange={(e) => set({ value: e.target.value })}
                />
              ) : (
                <Input
                  size={size}
                  value={textOf(values, f.metaDataId)}
                  onChange={(e) => set({ value: e.target.value })}
                />
              )}
            </FormField>
          </Col>
        );
      })}
    </Row>
  );
}
