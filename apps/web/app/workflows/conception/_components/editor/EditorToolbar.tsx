'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { Button, Dropdown, Segmented } from 'antd';
import type { MenuProps } from 'antd';
import { icons, iconDefaults } from '../../../../theme/icons';
import { useT } from '../../../../i18n/LocaleProvider';
import type { EditorViewMode } from '../../../_lib/editor-state';

export type ToolbarBusy = 'save' | 'verify' | 'publish' | 'archive' | 'draft' | null;

export interface EditorToolbarProps {
  /** Mobile (< 768 px) : seul « Enregistrer » reste visible, le reste passe dans « Plus ». */
  compact: boolean;
  readOnly: boolean;
  /** La version ouverte est un brouillon. */
  isDraftVersion: boolean;
  definitionArchived: boolean;
  dirty: boolean;
  busy: ToolbarBusy;
  canPublish: boolean;
  /** Pourquoi « Publier » est inactif (affiché près des boutons et relié par aria-describedby). */
  publishBlockedReason: string | null;
  /** Lien « Outils autorisés » : fourni UNIQUEMENT aux administrateurs (menu d'administration exigé par l'API). */
  toolGrantsLink?: string | null;
  view: EditorViewMode;
  onView(view: EditorViewMode): void;
  onSave(): void;
  onVerify(): void;
  onPublish(): void;
  onCreateDraft(): void;
  onArchive(): void;
  onAutoLayout(): void;
}

const ico = (name: keyof typeof icons): ReactNode => {
  const Glyph = icons[name];
  return <Glyph {...iconDefaults} size={16} />;
};

/** Barre d'outils : boutons texte + icône ; les actions secondaires vivent dans le menu « Plus ». */
export function EditorToolbar(p: EditorToolbarProps) {
  const { t, dir } = useT();
  const working = p.busy !== null;
  const saveDisabled = p.readOnly || !p.dirty || working;
  const verifyDisabled = p.readOnly || !p.isDraftVersion || working;
  const publishDisabled = !p.canPublish || working;

  // Éléments communs du menu « Plus ».
  const moreItems: NonNullable<MenuProps['items']> = [];
  if (p.compact) {
    moreItems.push(
      { key: 'verify', icon: ico('validated'), label: t('Vérifier'), disabled: verifyDisabled },
      { key: 'publish', icon: ico('send'), label: t('Publier…'), disabled: publishDisabled },
      { type: 'divider' },
    );
  }
  if (p.compact && p.toolGrantsLink) {
    moreItems.push({
      key: 'grants',
      label: <Link href={p.toolGrantsLink}>{t('Outils autorisés')}</Link>,
    });
  }
  moreItems.push(
    {
      key: 'draft',
      icon: ico('edit'),
      label: t('Créer un brouillon à partir de cette version'),
      // Pertinent seulement pour une version figée ; un workflow archivé n'accepte plus de brouillon.
      disabled: p.isDraftVersion || p.definitionArchived || working,
    },
    { key: 'layout', icon: ico('refresh'), label: t('Réorganiser automatiquement'), disabled: p.readOnly || working },
    { type: 'divider' },
    {
      key: 'archive',
      icon: ico('archive'),
      label: t('Archiver le workflow'),
      danger: true,
      disabled: p.definitionArchived || working,
    },
  );

  const onMore: MenuProps['onClick'] = ({ key }) => {
    if (key === 'verify') p.onVerify();
    else if (key === 'publish') p.onPublish();
    else if (key === 'draft') p.onCreateDraft();
    else if (key === 'layout') p.onAutoLayout();
    else if (key === 'archive') p.onArchive();
  };

  return (
    <div className="wfe-toolbar" role="toolbar" aria-label={t('Actions de l’éditeur')}>
      <div className="wfe-toolbar-group">
        <Button
          type="primary"
          icon={ico('document')}
          loading={p.busy === 'save'}
          disabled={saveDisabled}
          onClick={p.onSave}
        >
          {t('Enregistrer le brouillon')}
        </Button>
        {!p.compact && (
          <>
            <Button
              icon={ico('validated')}
              loading={p.busy === 'verify'}
              disabled={verifyDisabled}
              onClick={p.onVerify}
            >
              {t('Vérifier')}
            </Button>
            <Button
              icon={ico('send')}
              loading={p.busy === 'publish'}
              disabled={publishDisabled}
              onClick={p.onPublish}
              aria-describedby={p.publishBlockedReason ? 'wfe-publish-reason' : undefined}
            >
              {t('Publier')}
            </Button>
          </>
        )}
        {!p.compact && p.toolGrantsLink ? (
          <Link href={p.toolGrantsLink} className="wfe-link-btn">
            {t('Outils autorisés')}
          </Link>
        ) : null}
        <Dropdown menu={{ items: moreItems, onClick: onMore }} trigger={['click']} placement={dir === 'rtl' ? 'bottomRight' : 'bottomLeft'}>
          <Button icon={ico('menu')} aria-haspopup="menu">
            {t('Plus')}
          </Button>
        </Dropdown>
      </div>

      <Segmented<EditorViewMode>
        aria-label={t('Mode d’affichage')}
        value={p.view}
        onChange={p.onView}
        options={[
          { value: 'graph', label: t('Vue graphique') },
          { value: 'list', label: t('Vue liste') },
        ]}
      />

      {p.publishBlockedReason && !p.readOnly && (
        <p id="wfe-publish-reason" className="wfe-hint wfe-toolbar-reason">
          {t('Publication impossible : {reason}', { reason: p.publishBlockedReason })}
        </p>
      )}
    </div>
  );
}
