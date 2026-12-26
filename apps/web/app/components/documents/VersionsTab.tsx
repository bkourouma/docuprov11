'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  App,
  Button,
  Form,
  Input,
  Modal,
  Popconfirm,
  Timeline,
  Tooltip,
  Typography,
  Upload,
} from 'antd';
import type { UploadFile } from 'antd';
import { GedVersionChangeKind, type GedDocumentVersionRow } from '@archivage/types';
import { errorMessage } from '../../lib/api';
import { docVersionsApi } from '../../lib/doc-versions';
import { editeurApi, usesCollabRestore } from '../../lib/editeur';
import { EmptyState } from '../EmptyState';
import { LoadFailure } from '../LoadFailure';
import { StateTag, TabSkeleton } from './shared';
import type { TFunction } from '../../i18n/types';
import { useT } from '../../i18n/LocaleProvider';
import { icons } from '../../theme/icons';
import { fontSize, space } from '../../theme/tokens';

const { Text } = Typography;

/** 64 hex vers « 1a2b3c4d…9f8e7d6c » : assez pour comparer à l'oeil, le hash complet est copiable. */
const shortHash = (h: string) => `${h.slice(0, 8)}…${h.slice(-8)}`;

/** Libellé de la nature d'une version (équivalent traduit de `GED_VERSION_CHANGE_KIND_LABELS`). */
function changeKindLabel(kind: GedVersionChangeKind, t: TFunction): string {
  switch (kind) {
    case GedVersionChangeKind.Creation:
      return t('Création');
    case GedVersionChangeKind.Modification:
      return t('Modification');
    case GedVersionChangeKind.SynchroSource:
      return t('Synchro depuis la source');
    case GedVersionChangeKind.Restauration:
      return t('Restauration');
    case GedVersionChangeKind.ModificationIa:
      return t("Modification par l'IA");
  }
}

/**
 * Onglet « Versions » : chronologie des versions du document, dépôt d'une nouvelle version et
 * restauration d'une version antérieure.
 *
 * Restaurer ne réécrit jamais l'historique : le serveur crée une NOUVELLE version à partir de
 * l'ancienne. C'est ce que disent les textes de confirmation, pour qu'on n'hésite pas à restaurer
 * par crainte de perdre la version actuelle.
 *
 * `canEdit` ne fait que masquer les boutons : le serveur refuse de toute façon (403) sous le
 * niveau Modification.
 */
export function VersionsTab({
  documentId,
  canEdit,
  onChanged,
}: {
  documentId: number;
  canEdit: boolean;
  onChanged?: () => void;
}) {
  const { message } = App.useApp();
  const { t, format } = useT();
  const [rows, setRows] = useState<GedDocumentVersionRow[]>([]);
  const [loading, setLoading] = useState(true);
  // Échec de lecture mémorisé : il ne doit jamais se lire « Aucune version enregistrée ».
  const [failed, setFailed] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [fileList, setFileList] = useState<UploadFile[]>([]);
  const [summary, setSummary] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [restoringId, setRestoringId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      setRows(await docVersionsApi.list(documentId));
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [documentId]);

  useEffect(() => {
    void load();
  }, [load]);

  const closeModal = () => {
    setModalOpen(false);
    setFileList([]);
    setSummary('');
  };

  const submitNew = async () => {
    const file = fileList[0]?.originFileObj;
    if (!file) {
      message.warning(t('Choisissez un fichier PDF.'));
      return;
    }
    setSubmitting(true);
    try {
      const created = await docVersionsApi.create(documentId, file, { changeSummary: summary });
      message.success(t('Version {n} créée', { n: created.versionNumber }));
      closeModal();
      await load();
      onChanged?.();
    } catch (e) {
      // 409 « contenu identique », 403, 413… : le message de l'API dit quoi corriger.
      message.error(errorMessage(e, t('Création de la version impossible'), t));
    } finally {
      setSubmitting(false);
    }
  };

  const restore = async (row: GedDocumentVersionRow) => {
    setRestoringId(row.documentVersionId);
    try {
      const api = usesCollabRestore(rows, row) ? editeurApi : docVersionsApi;
      const created = await api.restore(documentId, row.documentVersionId);
      message.success(
        t('Version {from} restaurée en version {to}', {
          from: row.versionNumber,
          to: created.versionNumber,
        }),
      );
      await load();
      onChanged?.();
    } catch (e) {
      message.error(errorMessage(e, t('Restauration impossible'), t));
    } finally {
      setRestoringId(null);
    }
  };

  const copyHash = async (hash: string) => {
    try {
      await navigator.clipboard.writeText(hash);
      message.success(t('Empreinte copiée'));
    } catch {
      // Presse-papiers refusé (contexte non sécurisé, permission) : on le dit plutôt que de se taire.
      message.error(t('Copie impossible'));
    }
  };

  const openFile = async (versionId: number, fileId: number) => {
    try {
      await docVersionsApi.open(documentId, versionId, fileId);
    } catch (e) {
      message.error(errorMessage(e, t('Ouverture du fichier impossible'), t));
    }
  };

  const header = canEdit && (
    <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: space.md }}>
      <Button icon={<icons.upload size={16} />} onClick={() => setModalOpen(true)}>
        {t('Nouvelle version')}
      </Button>
    </div>
  );

  let body;
  if (loading) {
    body = <TabSkeleton rows={6} />;
  } else if (failed) {
    body = <LoadFailure compact title={t('Les versions n’ont pas pu être chargées')} onRetry={load} />;
  } else if (rows.length === 0) {
    body = <EmptyState compact icon="document" title={t('Aucune version enregistrée')} />;
  } else {
    body = (
      <Timeline
        items={rows.map((r) => ({
          key: r.documentVersionId,
          // Pastille primaire pour la version courante, teinte tertiaire pour les archivées.
          color: r.isCurrent ? 'var(--ant-color-primary)' : 'var(--ant-color-text-tertiary)',
          children: (
            <div style={{ display: 'flex', flexDirection: 'column', gap: space.xs }}>
              <div
                style={{ display: 'flex', gap: space.sm, alignItems: 'center', flexWrap: 'wrap' }}
              >
                <Text strong style={{ fontSize: fontSize.base }}>
                  {t('Version {n}', { n: r.versionNumber })}
                </Text>
                {r.isCurrent && <StateTag tone="brand">{t('Courante')}</StateTag>}
                {r.isValidated && <StateTag tone="success">{t('Validée')}</StateTag>}
                <StateTag tone="neutral">{changeKindLabel(r.changeKind, t)}</StateTag>
                {r.restoredFromVersionNumber != null && (
                  <Text type="secondary" style={{ fontSize: fontSize.xs }}>
                    {t('Restaurée depuis la v{n}', { n: r.restoredFromVersionNumber })}
                  </Text>
                )}
                {canEdit && !r.isCurrent && (
                  <Popconfirm
                    title={t('Restaurer la version {n} ?', { n: r.versionNumber })}
                    description={t("Une nouvelle version sera créée à partir de la v{n} ; l'historique est conservé.", {
                      n: r.versionNumber,
                    })}
                    okText={t('Restaurer')}
                    cancelText={t('Annuler')}
                    onConfirm={() => restore(r)}
                  >
                    <Button
                      icon={<icons.reset size={14} />}
                      loading={restoringId === r.documentVersionId}
                      aria-label={t('Restaurer la version {n}', { n: r.versionNumber })}
                    >
                      {t('Restaurer')}
                    </Button>
                  </Popconfirm>
                )}
              </div>
              <div
                style={{ display: 'flex', gap: space.sm, alignItems: 'center', flexWrap: 'wrap' }}
              >
                <Text type="secondary" style={{ fontSize: fontSize.xs }}>
                  {format.dateTime(r.createdAt)}
                </Text>
                <Text type="secondary" style={{ fontSize: fontSize.xs }}>
                  <icons.users
                    size={13}
                    strokeWidth={1.75}
                    style={{ verticalAlign: '-2px', marginInlineEnd: 4 }}
                  />
                  {r.createdByName ?? t('Auteur non journalisé')}
                </Text>
              </div>
              {r.changeSummary && <Text style={{ fontSize: fontSize.sm }}>{r.changeSummary}</Text>}
              {r.comment && (
                <Text type="secondary" style={{ fontSize: fontSize.xs }}>
                  {r.comment}
                </Text>
              )}
              {r.contentHash && (
                <div style={{ display: 'flex', gap: space.xs, alignItems: 'center' }}>
                  <Tooltip title={t('Empreinte du fichier (SHA-256) : {hash}', { hash: r.contentHash })}>
                    <Text code style={{ fontSize: fontSize.xs }}>
                      {shortHash(r.contentHash)}
                    </Text>
                  </Tooltip>
                  <Button
                    type="text"
                    icon={<icons.check size={14} />}
                    aria-label={t('Copier l’empreinte (SHA-256) de la version {n}', {
                      n: r.versionNumber,
                    })}
                    onClick={() => void copyHash(r.contentHash as string)}
                  />
                </div>
              )}
              {r.files.length > 0 && (
                <div style={{ display: 'flex', gap: space.sm, flexWrap: 'wrap' }}>
                  {r.files.map((f) => (
                    <Button
                      key={f.fileId}
                      type="link"
                      style={{ paddingInline: 0 }}
                      icon={<icons.view size={14} />}
                      aria-label={
                        f.originalName
                          ? t('Ouvrir {name} (version {n})', { name: f.originalName, n: r.versionNumber })
                          : t('Ouvrir le fichier {id} (version {n})', { id: f.fileId, n: r.versionNumber })
                      }
                      onClick={() => void openFile(r.documentVersionId, f.fileId)}
                    >
                      {f.originalName
                        ? t('Ouvrir — {name}', { name: f.originalName })
                        : t('Ouvrir')}
                    </Button>
                  ))}
                </div>
              )}
            </div>
          ),
        }))}
      />
    );
  }

  return (
    <>
      {header}
      {body}
      <Modal
        title={t('Nouvelle version')}
        open={modalOpen}
        onCancel={closeModal}
        onOk={() => void submitNew()}
        okText={t('Créer la version')}
        cancelText={t('Annuler')}
        confirmLoading={submitting}
        // Avec une icône : pas d’animation de l’icône de chargement, qui sinon peut rester dans le bouton.
        okButtonProps={{ disabled: fileList.length === 0, icon: <icons.upload size={16} /> }}
        destroyOnHidden
      >
        <Text type="secondary" style={{ display: 'block', marginBottom: space.md }}>
          {t(
            "Le fichier déposé devient la version courante. La version actuelle est conservée dans l'historique et reste consultable.",
          )}
        </Text>
        <Form layout="vertical">
          <Form.Item label={t('Fichier PDF')} required>
            <Upload
              accept=".pdf,application/pdf"
              maxCount={1}
              fileList={fileList}
              // Pas d'envoi automatique : le fichier part avec le résumé, en un seul POST.
              beforeUpload={(file) => {
                if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
                  message.error(t('Seuls les fichiers PDF sont acceptés.'));
                  return Upload.LIST_IGNORE;
                }
                return false;
              }}
              onChange={({ fileList: l }) => setFileList(l.slice(-1))}
            >
              <Button icon={<icons.upload size={16} />}>{t('Choisir un PDF')}</Button>
            </Upload>
          </Form.Item>
          <Form.Item label={t('Résumé du changement (facultatif)')}>
            <Input.TextArea
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              maxLength={500}
              showCount
              rows={3}
              placeholder={t('Ex. : pages 3 et 4 remplacées après correction')}
            />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
