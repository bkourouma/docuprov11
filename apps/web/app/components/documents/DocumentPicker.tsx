'use client';

import { useEffect, useRef, useState } from 'react';
import { Button, Select } from 'antd';
import { errorMessage } from '../../lib/api';
import { searchDocumentsByLabel, type DocumentSearchRow } from '../../lib/espaces';
import { useT } from '../../i18n/LocaleProvider';
import { space as spacing } from '../../theme/tokens';
import { createSequence, numericDocumentId } from './picker-logic';

/** Libellé d'une option : titre, type de document, mention éventuelle. */
export function documentOptionLabel(d: DocumentSearchRow, suffix = ''): string {
  return `${d.label}${d.documentType ? ` — ${d.documentType}` : ''}${suffix}`;
}

type CommonProps = {
  /** Identifiant du champ (pour le `<label htmlFor>` posé par l'appelant). */
  id?: string;
  /** Documents déjà pris : proposés grisés avec la mention « déjà rattaché » (ou `disabledSuffix`). */
  disabledIds?: number[];
  disabledSuffix?: string;
  placeholder?: string;
  disabled?: boolean;
  autoFocus?: boolean;
  status?: 'error';
  /** Relais des attributs posés par `FormField` (aide, erreur, obligatoire). */
  'aria-describedby'?: string;
  'aria-invalid'?: boolean;
  'aria-required'?: boolean;
  /** Prévient l'appelant quand la recherche échoue (pour son propre retour d'erreur). */
  onSearchError?: (message: string) => void;
  /**
   * Un texte entièrement numérique (ex. « 1204 ») est aussi proposé comme « Document n° 1204 » en tête
   * de liste : la recherche par libellé ne retrouve pas un document par son numéro.
   */
  allowDocumentNumber?: boolean;
};

type SingleProps = CommonProps & {
  mode?: 'single';
  value: number | undefined;
  onChange: (value: number | undefined) => void;
};

type MultiProps = CommonProps & {
  mode: 'multiple';
  value: number[];
  onChange: (value: number[]) => void;
};

/**
 * Choix d'un (ou de plusieurs) document(s) par son libellé, via la recherche documentaire
 * existante (`searchDocumentsByLabel`) : une requête par pause de frappe, deux caractères au
 * minimum. Extrait du rattachement d'un document à un espace pour être réutilisé (gouvernance).
 *
 * Un échec de recherche est dit dans la liste, avec « Réessayer » : il ne se confond pas avec
 * « Aucun résultat ».
 */
export function DocumentPicker(props: SingleProps | MultiProps) {
  const { t } = useT();
  const { id, disabledIds = [], disabledSuffix = ` (${t('déjà rattaché')})`, placeholder, disabled, autoFocus, status } = props;
  const [options, setOptions] = useState<DocumentSearchRow[]>([]);
  // Libellés des documents déjà choisis : l'option disparaît de la liste à la recherche suivante.
  const known = useRef(new Map<number, DocumentSearchRow>());
  const [searching, setSearching] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const lastText = useRef('');
  const [typed, setTyped] = useState('');
  // Une réponse tardive ne doit pas écraser une réponse plus récente.
  const sequence = useRef(createSequence());
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const onSearchErrorRef = useRef(props.onSearchError);
  onSearchErrorRef.current = props.onSearchError;

  useEffect(
    () => () => {
      clearTimeout(timer.current);
      sequence.current.invalidate();
    },
    [],
  );

  const run = async (text: string) => {
    const seq = sequence.current.next();
    setSearching(true);
    setFailure(null);
    try {
      const rows = await searchDocumentsByLabel(text);
      if (!sequence.current.isCurrent(seq)) return;
      rows.forEach((r) => known.current.set(r.documentId, r));
      setOptions(rows);
    } catch (e) {
      if (!sequence.current.isCurrent(seq)) return;
      const msg = errorMessage(e, t('La recherche a échoué.'), t);
      setFailure(msg);
      setOptions([]);
      onSearchErrorRef.current?.(msg);
    } finally {
      if (sequence.current.isCurrent(seq)) setSearching(false);
    }
  };

  /** Anti-rebond : une requête par pause de frappe, pas une par touche. */
  const onSearch = (text: string) => {
    clearTimeout(timer.current);
    lastText.current = text.trim();
    setTyped(lastText.current);
    if (lastText.current.length < 2) {
      sequence.current.invalidate();
      setOptions([]);
      setFailure(null);
      setSearching(false);
      return;
    }
    timer.current = setTimeout(() => void run(lastText.current), 300);
  };

  // Les documents choisis restent dans les options pour que leur libellé reste affiché.
  const selectedIds = props.mode === 'multiple' ? props.value : props.value === undefined ? [] : [props.value];
  // Numéro tapé : option « Document n° … » en tête (valeur = identifiant), avant les résultats par libellé.
  const typedId = props.allowDocumentNumber ? numericDocumentId(typed) : null;
  // Rien n'est écrit dans `known` pendant le rendu : la ligne « Document n° … » est dérivée ici,
  // et mémorisée seulement à la sélection (`remember`).
  const typedRow: DocumentSearchRow | null =
    typedId === null
      ? null
      : (known.current.get(typedId) ?? {
          documentId: typedId,
          label: t('Document n° {id}', { id: typedId }),
          documentType: null,
          documentDate: null,
        });
  const remember = (ids: number[]) => {
    if (typedRow && ids.includes(typedRow.documentId) && !known.current.has(typedRow.documentId)) {
      known.current.set(typedRow.documentId, typedRow);
    }
  };
  const rows = [...options];
  if (typedId !== null) {
    const numberRow = typedRow;
    const at = rows.findIndex((r) => r.documentId === typedId);
    if (at >= 0) rows.splice(at, 1);
    if (numberRow) rows.unshift(numberRow);
  }
  for (const sid of selectedIds) {
    const row = known.current.get(sid);
    if (row && !rows.some((r) => r.documentId === sid)) rows.push(row);
  }

  const notFound = failure ? (
    <div role="alert" style={{ display: 'flex', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' }}>
      <span>{failure}</span>
      <Button type="link" onClick={() => void run(lastText.current)}>
        {t('Réessayer')}
      </Button>
    </div>
  ) : searching ? (
    t('Recherche…')
  ) : (
    t('Aucun résultat')
  );

  const common = {
    id,
    showSearch: true,
    filterOption: false,
    onSearch,
    loading: searching,
    disabled,
    autoFocus,
    status,
    'aria-describedby': props['aria-describedby'],
    'aria-invalid': props['aria-invalid'],
    'aria-required': props['aria-required'],
    style: { width: '100%' },
    placeholder: placeholder ?? t('Saisissez au moins 2 caractères'),
    notFoundContent: notFound,
    options: rows.map((d) => ({
      value: d.documentId,
      disabled: disabledIds.includes(d.documentId),
      label: documentOptionLabel(d, disabledIds.includes(d.documentId) ? disabledSuffix : ''),
    })),
  };

  if (props.mode === 'multiple') {
    return (
      <Select
        {...common}
        mode="multiple"
        value={props.value}
        onChange={(v: number[]) => {
          remember(v);
          props.onChange(v);
        }}
      />
    );
  }
  return (
    <Select
      {...common}
      value={props.value}
      onChange={(v: number | undefined) => {
        if (v !== undefined) remember([v]);
        props.onChange(v);
      }}
    />
  );
}
