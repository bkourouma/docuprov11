'use client';

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Input, Select, TreeSelect, Typography } from 'antd';
import { icons } from '../theme/icons';
import { radii } from '../theme/tokens';
import { useT } from '../i18n/LocaleProvider';
import { useNotify } from './feedback';
import { decideTextCommit, selectedIdOf, withEmptyOption } from './editable-logic';

/**
 * Cellules « cliquer pour modifier » partagées par les pages de référentiels
 * (auparavant dupliquées dans chaque page admin).
 *
 * Affordance : curseur main + crayon primaire au survol ET au focus clavier
 * (la cellule est un vrai bouton : role/tabIndex, activation Entrée/Espace,
 * anneau de focus global de globals.css).
 * Validation : Entrée/blur. Champ requis vidé → restauré. Champ optionnel vidé
 * → enregistre la valeur vide. Retour visuel : flash bref après sauvegarde.
 * Échap annule sans enregistrer. Un enregistrement en cours désactive le champ (aria-busy) et
 * ne peut pas être doublé ; un échec est dit dans la langue courante et la valeur d'avant est conservée.
 */

const Pencil = icons['edit'];

export interface TreeOption {
  value: number;
  title: string;
  children?: TreeOption[];
}

function Display({
  children,
  onClick,
  mono,
}: {
  children: ReactNode;
  onClick: () => void;
  mono?: boolean;
}) {
  // Révélation du crayon au clavier : la souris est déjà couverte par
  // `.da-editable:hover` (globals.css), qui force l'opacité en !important.
  const { t } = useT();
  const [keyboardFocus, setKeyboardFocus] = useState(false);

  return (
    <span
      className={`da-editable${mono ? ' da-mono' : ''}`}
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        // Espace ferait défiler la page : on consomme l'événement.
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
      // Pas de crayon sur un focus pris à la souris : seul le focus VISIBLE compte.
      onFocus={(e) => setKeyboardFocus(e.currentTarget.matches(':focus-visible'))}
      onBlur={() => setKeyboardFocus(false)}
      title={t('Cliquer pour modifier')}
      style={{
        cursor: 'pointer',
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        minHeight: 24,
        minWidth: 80,
      }}
    >
      <span>{children}</span>
      <span
        className="da-editable-pen"
        aria-hidden
        style={{
          display: 'inline-flex',
          opacity: keyboardFocus ? 1 : 0,
          // Le crayon hérite de la couleur du texte qu'il accompagne.
          color: 'inherit',
        }}
      >
        <Pencil size={13} strokeWidth={1.75} />
      </span>
    </span>
  );
}

const Dash = <Typography.Text type="secondary">—</Typography.Text>;

/**
 * Enregistrement gardé : un seul à la fois (ref, donc effectif avant le prochain rendu : Entrée puis
 * blur ne le doublent pas) et un échec est dit dans la langue courante. `run` rend `true` si l'enregistrement a abouti.
 */
function useGuardedSave() {
  const notify = useNotify();
  const { t } = useT();
  const savingRef = useRef(false);
  const [saving, setSaving] = useState(false);

  const run = useCallback(
    async (save: () => Promise<void>): Promise<boolean> => {
      if (savingRef.current) return false;
      savingRef.current = true;
      setSaving(true);
      try {
        await save();
        return true;
      } catch (e) {
        notify.error(e, t('Enregistrement impossible. Réessayez.'));
        return false;
      } finally {
        savingRef.current = false;
        setSaving(false);
      }
    },
    [notify, t],
  );

  return { saving, savingRef, run };
}

export function EditableText({
  value,
  required,
  mono,
  onSave,
}: {
  value: string | null;
  required?: boolean;
  mono?: boolean;
  onSave: (v: string) => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [flash, setFlash] = useState(false);
  const [draft, setDraft] = useState(value ?? '');
  const { t } = useT();
  const { saving, savingRef, run } = useGuardedSave();
  // Échap : la sortie du champ qui suit ne doit pas valoir validation.
  const cancelledRef = useRef(false);

  useEffect(() => setDraft(value ?? ''), [value]);

  const commit = async () => {
    if (savingRef.current || cancelledRef.current) return;
    const decision = decideTextCommit({ draft, value, required });
    if (decision.action === 'restore') {
      setDraft(value ?? '');
      setEditing(false);
      return;
    }
    if (decision.action === 'keep') {
      setEditing(false);
      return;
    }
    // On ne quitte l'édition qu'une fois l'enregistrement terminé ; en cas d'échec, la valeur
    // d'avant est conservée (le toast dit pourquoi).
    const ok = await run(() => onSave(decision.next));
    if (!ok) setDraft(value ?? '');
    setEditing(false);
    if (ok) {
      setFlash(true);
      setTimeout(() => setFlash(false), 1200);
    }
  };

  if (editing) {
    return (
      <Input
        autoFocus
        size="small"
        value={draft}
        disabled={saving}
        aria-busy={saving || undefined}
        aria-label={t('Modifier la valeur')}
        status={required && !draft.trim() ? 'error' : undefined}
        onChange={(e) => setDraft(e.target.value)}
        onPressEnter={() => void commit()}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            cancelledRef.current = true;
            setDraft(value ?? '');
            setEditing(false);
          }
        }}
        onBlur={() => void commit()}
      />
    );
  }

  return (
    <span
      style={
        flash
          ? {
              borderRadius: radii.base,
              transition: 'background 1.2s',
              background: 'var(--ant-color-primary-bg)',
            }
          : undefined
      }
    >
      <Display
        onClick={() => {
          cancelledRef.current = false;
          setEditing(true);
        }}
        mono={mono}
      >
        {value || Dash}
      </Display>
    </span>
  );
}

export function EditableSelect({
  currentId,
  currentLabel,
  options,
  onSave,
}: {
  currentId: number | null;
  currentLabel: string;
  options: { value: number; label: string }[];
  onSave: (v: number | null) => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const { t } = useT();
  const [open, setOpen] = useState(true);
  const { saving, savingRef, run } = useGuardedSave();

  if (!editing) {
    return (
      <Display
        onClick={() => {
          setOpen(true);
          setEditing(true);
        }}
      >
        {currentLabel || Dash}
      </Display>
    );
  }

  return (
    <Select
      autoFocus
      aria-label={t('Modifier la valeur')}
      open={open}
      style={{ minWidth: 180 }}
      size="small"
      defaultValue={currentId ?? undefined}
      options={options}
      showSearch
      optionFilterProp="label"
      placeholder={t('Sélectionner')}
      loading={saving}
      disabled={saving}
      aria-busy={saving || undefined}
      onChange={(v) => {
        // Le sélecteur reste affiché (chargement) jusqu'au bout de l'enregistrement ; en cas
        // d'échec la valeur d'avant reste celle affichée (le toast dit pourquoi).
        setOpen(false);
        void run(() => onSave((v as number | undefined) ?? null)).then(() => setEditing(false));
      }}
      onOpenChange={(o) => {
        if (savingRef.current) return;
        setOpen(o);
        if (!o) setEditing(false);
      }}
    />
  );
}

export function EditableLocation({
  currentId,
  currentLabel,
  options,
  onSave,
  allowEmpty = true,
  emptyLabel,
}: {
  currentId: number | null;
  currentLabel: string;
  options: TreeOption[];
  onSave: (v: number | null) => Promise<void>;
  /** Propose l'option « aucun » (enregistre `null`) quand une valeur est posée. */
  allowEmpty?: boolean;
  /** Libellé déjà traduit de cette option (défaut : « Aucun rattachement »). */
  emptyLabel?: string;
}) {
  const [editing, setEditing] = useState(false);
  const { t } = useT();
  const [open, setOpen] = useState(true);
  const { saving, savingRef, run } = useGuardedSave();
  // AntD annonce une liste « <id>_list » que l'arbre ne pose pas : la référence doit exister.
  const treeId = useId();

  if (!editing) {
    return (
      <Display
        onClick={() => {
          setOpen(true);
          setEditing(true);
        }}
      >
        {currentLabel || Dash}
      </Display>
    );
  }

  return (
    <TreeSelect
      autoFocus
      id={treeId}
      popupRender={(tree) => <div id={`${treeId}_list`}>{tree}</div>}
      aria-label={t('Modifier la valeur')}
      open={open}
      style={{ minWidth: 220 }}
      size="small"
      defaultValue={currentId ?? undefined}
      treeData={
        allowEmpty ? withEmptyOption(options, currentId, emptyLabel ?? t('Aucun rattachement')) : options
      }
      showSearch
      treeNodeFilterProp="title"
      placeholder={t('Sélectionner')}
      loading={saving}
      disabled={saving}
      aria-busy={saving || undefined}
      onChange={(v) => {
        // Le sélecteur reste affiché (chargement) jusqu'au bout de l'enregistrement ; en cas
        // d'échec la valeur d'avant reste celle affichée (le toast dit pourquoi).
        setOpen(false);
        void run(() => onSave(selectedIdOf(v))).then(() => setEditing(false));
      }}
      onOpenChange={(o) => {
        if (savingRef.current) return;
        setOpen(o);
        if (!o) setEditing(false);
      }}
    />
  );
}
