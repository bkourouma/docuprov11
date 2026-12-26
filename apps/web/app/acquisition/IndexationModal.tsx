'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { Button, Card, Col, Grid, Modal, Row, Space, Table, Tooltip, Typography } from 'antd';
import type { TableColumnsType } from 'antd';
import { apiBlob, apiJson } from '../lib/api';
import { metaDataDocumentTypesApi, type MetaDataField, type MetaDataValue } from '../lib/archives';
import { MetaDataFields, type MetaValues } from '../components/MetaDataFields';
import { EmptyState } from '../components/EmptyState';
import { LoadFailure } from '../components/LoadFailure';
import { PdfViewer } from '../components/viewer/PdfViewer';
import { StatusBadge } from '../components/StatusBadge';
import { useFeedback, useNotify } from '../components/feedback';
import { icons } from '../theme/icons';
import { fontSize, radii, space } from '../theme/tokens';
import { useT } from '../i18n/LocaleProvider';
import { shortcutAction, toShortcutEvent } from './shortcuts';
import { QrIncidentAlert } from './QrIncidentAlert';
import { HiddenDocumentsAlert } from './HiddenDocumentsAlert';
import type { QrIncidents } from './qr-incidents';

const { Text } = Typography;

export interface DocFile {
  fileId: number;
  fileExtension: string;
  pageCount: number | null;
}
export interface BatchDoc {
  documentId: number;
  label: string;
  cote: string | null;
  documentTypeId: number | null;
  planId: number | null;
  dossierId: number | null;
  confidentialiteId: number | null;
  documentDate: string | null;
  isArchived: boolean;
  /** Valeurs déjà enregistrées des métadonnées du type (renvoyées par le serveur). */
  metadataValues?: MetaDataValue[];
  file: DocFile | null;
}

/** Copie de travail d'un document : le tableau du serveur devient une map éditable par métadonnée. */
type DraftDoc = BatchDoc & { metaValues: MetaValues };

/** Valeur partagée par tous les documents pour un champ, ou null s'ils diffèrent (ou si la liste est vide). */
function commonValue<T>(docs: BatchDoc[], get: (d: BatchDoc) => T): T | null {
  if (docs.length === 0) return null;
  const first = get(docs[0]!);
  return docs.every((d) => get(d) === first) ? first : null;
}

/**
 * Rappel du classement du lot pendant l'indexation, en lecture seule.
 *
 * Un `Descriptions` horizontal ne convient pas : dans le panneau étroit de la visionneuse, il
 * répartit la largeur entre ses colonnes et finit par casser les valeurs lettre à lettre
 * (« A rr êt é »). Ici le libellé occupe une colonne fixe et la valeur prend tout le reste, donc
 * le texte se coupe normalement, quelle que soit la largeur disponible.
 */
function ClassementLu({ items }: { items: Array<{ label: string; value: ReactNode }> }) {
  return (
    <div
      style={{
        display: 'grid',
        gap: space.sm,
        padding: `${space.sm}px ${space.md}px`,
        borderRadius: radii.card,
        background: 'var(--ant-color-bg-layout)',
      }}
    >
      {items.map((it) => (
        <div key={it.label} style={{ display: 'flex', gap: space.md, alignItems: 'baseline' }}>
          <Text type="secondary" style={{ fontSize: fontSize.xs, width: 118, flex: 'none' }}>
            {it.label}
          </Text>
          <span style={{ minWidth: 0, fontSize: fontSize.sm, fontWeight: 500 }}>{it.value}</span>
        </div>
      ))}
    </div>
  );
}

export interface IndexationModalProps {
  open: boolean;
  /** Document affiché à l'ouverture. */
  startIndex: number;
  batchId: number | null;
  documents: BatchDoc[];
  /** Remonte la liste mise à jour après un enregistrement ou une validation. */
  onDocumentsChange: (docs: BatchDoc[]) => void;
  onClose: () => void;
  typeLabel: Map<number, string>;
  planLabel: Map<number, string>;
  confidentialiteLabel: Map<number, string>;
  dossierPath: (dossierId: number) => string;
  /** Intercalaires QR ignorés du lot : rappelés en tête de la fenêtre. Absent ou nul, rien ne s'affiche. */
  qrIncidents?: QrIncidents | null;
  /** Documents du lot que ce compte ne peut pas ouvrir : le lot ne peut pas être finalisé ici. */
  hiddenCount?: number;
}

/**
 * Fenêtre d'indexation d'un lot : aperçu du PDF à gauche, métadonnées à droite, navigation entre
 * documents, « Enregistrer » (sans valider) et « Valider » (archive).
 */
export function IndexationModal({
  open,
  startIndex,
  batchId,
  documents,
  onDocumentsChange,
  onClose,
  typeLabel,
  planLabel,
  confidentialiteLabel,
  dossierPath,
  qrIncidents,
  hiddenCount = 0,
}: IndexationModalProps) {
  const notify = useNotify();
  const { t, tn, dir } = useT();
  const { confirm } = useFeedback();
  const screens = Grid.useBreakpoint();
  const isWide = !!screens.lg;

  const [idx, setIdx] = useState(0); // document affiché dans la visionneuse
  const [viewerUrl, setViewerUrl] = useState<string | null>(null);
  const [viewerLoading, setViewerLoading] = useState(false);
  const [viewerError, setViewerError] = useState(false);
  const [viewerReload, setViewerReload] = useState(0);
  const [savingAll, setSavingAll] = useState(false);
  const [dirty, setDirty] = useState(false);
  // Copie de travail par document : lignes éditables du tableau d'indexation.
  const [draftDocs, setDraftDocs] = useState<DraftDoc[]>([]);
  // L'enregistrement peut partir du raccourci clavier « Entrée », dont l'écouteur n'est posé
  // qu'une fois par ouverture : il capturerait sinon la copie de travail du rendu où il a été
  // posé, et perdrait toutes les saisies faites depuis. Les refs sont la source à jour.
  const draftDocsRef = useRef<DraftDoc[]>([]);
  const dirtyRef = useRef(false);
  const savingRef = useRef(false);
  // Champs de métadonnées par type de document, chargés à la demande. Le `ref` porte la vérité
  // (lisible sans attendre un rendu, et sert de verrou anti-appels concurrents) ; l'état ne sert
  // qu'à déclencher le rendu.
  const fieldsRef = useRef<Record<number, MetaDataField[]>>({});
  const [fieldsByType, setFieldsByType] = useState<Record<number, MetaDataField[]>>({});
  // Types dont les champs n'ont pas pu être lus : dits à l'écran, avec « Réessayer ».
  const [failedFieldTypes, setFailedFieldTypes] = useState<number[]>([]);
  // Métadonnées communes, recopiées sur tout le lot via « Appliquer à tous » — seule saisie
  // partagée qui reste à l'indexation.
  const [cmMeta, setCmMeta] = useState<MetaValues>({});
  // Classement du lot, en LECTURE SEULE : valeur commune à tous les documents, ou `null` s'ils
  // diffèrent (lot QR hétérogène). Sert à afficher, et à savoir quels champs de type proposer.
  const [cmType, setCmType] = useState<number | null>(null);
  const [cmPlan, setCmPlan] = useState<number | null>(null);
  const [cmDossier, setCmDossier] = useState<number | null>(null);
  const [cmConfidentialite, setCmConfidentialite] = useState<number | null>(null);

  const currentDoc = draftDocs[idx] ?? null;
  const docId = currentDoc?.documentId;
  const fileId = currentDoc?.file?.fileId;
  // Un seul document (mode « sans intercalaire » fusionné, ou lot QR à 1 doc) : pas de tableau
  // ni d'« appliquer à tous » — le formulaire édite directement ce document.
  const isSingle = draftDocs.length === 1;
  const commonFields = fieldsByType[cmType ?? -1] ?? [];
  const currentTypeId = currentDoc?.documentTypeId ?? null;
  const currentFields = fieldsByType[currentTypeId ?? -1] ?? [];
  const validatedCount = documents.filter((d) => d.isArchived).length;

  /** Champs de métadonnées d'un type, mis en cache : un lot peut mélanger les types. */
  const loadFields = useCallback(async (typeId: number | null): Promise<MetaDataField[]> => {
    if (typeId == null) return [];
    const cached = fieldsRef.current[typeId];
    if (cached) return cached;
    try {
      const fields = await metaDataDocumentTypesApi.fields(typeId);
      fieldsRef.current = { ...fieldsRef.current, [typeId]: fields };
      setFieldsByType(fieldsRef.current);
      setFailedFieldTypes((prev) => prev.filter((x) => x !== typeId));
      return fields;
    } catch {
      // L'indexation reste possible sur les champs standard ; l'écran dit que les champs manquent.
      setFailedFieldTypes((prev) => (prev.includes(typeId) ? prev : [...prev, typeId]));
      return [];
    }
  }, []);

  // Garde la copie de travail alignée sur les documents du serveur et résout le classement
  // commun affiché (lecture seule) en haut du panneau.
  useEffect(() => {
    // Le classement arrive DÉJÀ POSÉ par le serveur (type du lot en repli du QR, plan du
    // paramétrage) : l'écran ne le recalcule plus, il l'affiche.
    const copy: DraftDoc[] = documents.map((d) => ({
      ...d,
      metaValues: Object.fromEntries(
        (d.metadataValues ?? []).map((v) => [v.metaDataId, v]),
      ) as MetaValues,
    }));
    // Charge les champs de tous les types présents dans le lot (types hérités des intercalaires
    // compris), pour que le formulaire dynamique soit prêt quelle que soit la ligne sélectionnée.
    [...new Set(copy.map((d) => d.documentTypeId))].forEach((x) => void loadFields(x));
    setDraftDocs(copy);
    setDirty(false);
    setCmType(commonValue(copy, (d) => d.documentTypeId));
    setCmPlan(commonValue(copy, (d) => d.planId));
    setCmDossier(commonValue(copy, (d) => d.dossierId));
    setCmConfidentialite(commonValue(copy, (d) => d.confidentialiteId));
    // Document unique : le formulaire commun EST celui du document, il doit donc repartir des
    // valeurs déjà enregistrées. À plusieurs, il reste vide (« un champ vide n'est pas modifié »).
    setCmMeta(copy.length === 1 ? copy[0]!.metaValues : {});
  }, [documents, loadFields]);

  // Miroirs de la copie de travail pour les gestionnaires à longue durée de vie.
  useEffect(() => {
    draftDocsRef.current = draftDocs;
  }, [draftDocs]);
  useEffect(() => {
    dirtyRef.current = dirty;
  }, [dirty]);

  // À l'ouverture, on se place sur le document demandé.
  useEffect(() => {
    if (open) setIdx(startIndex);
  }, [open, startIndex]);

  // Libère l'aperçu à la fermeture.
  useEffect(() => {
    if (!open) {
      setViewerUrl((old) => {
        if (old) URL.revokeObjectURL(old);
        return null;
      });
      setViewerError(false);
    }
  }, [open]);

  // Charge l'aperçu à chaque changement de document affiché. Un échec n'est pas un « aucun
  // aperçu » : il se dit, avec « Réessayer ».
  useEffect(() => {
    if (!open || docId == null) return;
    let cancelled = false;
    setViewerError(false);
    if (fileId == null) {
      setViewerLoading(false);
      setViewerUrl((old) => {
        if (old) URL.revokeObjectURL(old);
        return null;
      });
      return;
    }
    void (async () => {
      try {
        setViewerLoading(true);
        const blob = await apiBlob(`/documents/${docId}/files/${fileId}/content`);
        if (cancelled) return;
        const url = URL.createObjectURL(blob);
        setViewerUrl((old) => {
          if (old) URL.revokeObjectURL(old);
          return url;
        });
      } catch {
        if (cancelled) return;
        // Ne pas laisser l'aperçu du document précédent sous le nom de celui-ci.
        setViewerUrl((old) => {
          if (old) URL.revokeObjectURL(old);
          return null;
        });
        setViewerError(true);
      } finally {
        if (!cancelled) setViewerLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, docId, fileId, viewerReload]);

  // Demande de fermeture (Échap / croix) : protège les saisies non enregistrées.
  const attemptClose = useCallback(() => {
    if (dirty) {
      confirm({
        title: t('Modifications non enregistrées'),
        content: t('Vous avez des modifications non enregistrées. Fermer quand même ?'),
        okText: t('Fermer sans enregistrer'),
        danger: true,
        onOk: onClose,
      });
    } else {
      onClose();
    }
  }, [dirty, confirm, onClose, t]);

  /** Saisie d'un champ de métadonnée sur un document. */
  const updateRowMeta = (index: number, metaDataId: number, value: MetaDataValue) => {
    setDirty(true);
    setDraftDocs((prev) =>
      prev.map((d, i) =>
        i === index ? { ...d, metaValues: { ...d.metaValues, [metaDataId]: value } } : d,
      ),
    );
  };

  /** Une valeur commune n'est poussée que si elle est réellement renseignée. */
  const isFilled = (v: MetaDataValue | undefined) =>
    v != null && (v.metaDataListItemId != null || (v.value ?? '').trim() !== '');

  /**
   * Recopie les métadonnées communes sur tous les documents du lot. Le classement n'y figure plus :
   * il est fixé en amont par le type du lot (ou par les intercalaires QR), donc identique partout.
   */
  const applyCommonToAll = () => {
    const filledMeta = Object.values(cmMeta).filter(isFilled);
    if (filledMeta.length === 0) {
      notify.info(t('Renseignez au moins un champ commun à appliquer.'));
      return;
    }
    setDirty(true);
    setDraftDocs((prev) =>
      prev.map((d) => {
        // Un lot peut mélanger les types : on ne pousse sur chaque document que les métadonnées
        // qui appartiennent à SON type, les autres n'auraient nulle part où s'afficher.
        const allowed = new Set(
          (fieldsRef.current[d.documentTypeId ?? -1] ?? []).map((f) => f.metaDataId),
        );
        const metaValues = { ...d.metaValues };
        filledMeta.forEach((v) => {
          if (allowed.has(v.metaDataId)) metaValues[v.metaDataId] = v;
        });
        return { ...d, metaValues };
      }),
    );
    notify.success(t('Champs communs appliqués à tous les documents.'));
  };

  /** Persiste l'indexation de chaque document ; avec `validate`, archive tout le lot. */
  const saveAll = async (validate: boolean) => {
    const docs = draftDocsRef.current;
    if (docs.length === 0 || savingRef.current) return;
    savingRef.current = true;
    setSavingAll(true);
    try {
      for (const d of docs) {
        // Le classement n'est plus transmis : l'API le refuserait (il est posé à la création du
        // document, depuis le type du lot). Ne partent que les métadonnées et la validation.
        const body: Record<string, unknown> = {};
        if (validate) body.validate = true;
        // Envoi EXHAUSTIF des champs du type : un champ vidé à l'écran doit effacer sa valeur en
        // base. Si les champs du type n'ont pas pu être chargés, on n'envoie rien plutôt que de
        // risquer d'effacer des valeurs qu'on n'a jamais affichées.
        const fields = fieldsRef.current[d.documentTypeId ?? -1];
        if (fields) {
          body.metadataValues = fields.map((f) => ({
            metaDataId: f.metaDataId,
            value: d.metaValues[f.metaDataId]?.value ?? null,
            metaDataListItemId: d.metaValues[f.metaDataId]?.metaDataListItemId ?? null,
          }));
        }
        // Rien à envoyer (document sans métadonnée, hors validation) : inutile d'appeler l'API,
        // qui refuserait un corps vide.
        if (Object.keys(body).length === 0) continue;
        await apiJson(`/documents/${d.documentId}/indexation`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        });
      }
      setDirty(false);
      // Reflète dans la liste source ; à la validation, la page referme tout. Les métadonnées y
      // sont reportées aussi : sinon l'effet de synchronisation reconstruirait la copie de
      // travail à partir des valeurs d'AVANT l'enregistrement.
      onDocumentsChange(
        docs.map(({ metaValues, ...d }) => ({
          ...d,
          isArchived: validate ? true : d.isArchived,
          metadataValues: Object.values(metaValues),
        })),
      );
      if (!validate) notify.success(t('Indexation enregistrée.'));
      // Lot incomplet à l'écran : la page n'annonce rien, on confirme donc la validation ici.
      else if (hiddenCount > 0) notify.success(t('Documents validés.'));
    } catch (e) {
      notify.error(e, t('Enregistrement impossible.'));
    } finally {
      savingRef.current = false;
      setSavingAll(false);
    }
  };

  /** « Enregistrer » : sans valider, et seulement s'il y a quelque chose à enregistrer. */
  const saveDraft = () => {
    if (!dirtyRef.current) return;
    void saveAll(false);
  };
  const saveDraftRef = useRef(saveDraft);
  useEffect(() => {
    saveDraftRef.current = saveDraft;
  });
  const countRef = useRef(0);
  useEffect(() => {
    countRef.current = draftDocs.length;
  }, [draftDocs.length]);

  // Avec des documents masqués, on ne parle ni de « tout le lot » ni de sa finalisation.
  const validateLabel =
    hiddenCount > 0
      ? t('Valider les documents affichés')
      : isSingle
        ? t('Valider le document')
        : t('Valider tout le lot');

  const confirmValidateAll = () =>
    confirm({
      title: validateLabel,
      content:
        hiddenCount > 0
          ? t('Les documents affichés seront archivés. Continuer ?')
          : isSingle
            ? t('Le document sera archivé. Continuer ?')
            : t('Tous les documents seront archivés. Cette action finalise le lot. Continuer ?'),
      okText: hiddenCount > 0 || isSingle ? validateLabel : t('Valider le lot'),
      onOk: () => saveAll(true),
    });

  const go = (delta: number) =>
    setIdx((i) => Math.max(0, Math.min(i + delta, draftDocs.length - 1)));

  // Raccourcis : ←/↑ et →/↓ changent de document ; Entrée enregistre, seulement sur le fond de la
  // modale. Rien ne se passe dans un champ, sur un bouton ou un lien, ni dans la visionneuse
  // (qui gère ses propres flèches), ni sous une boîte de confirmation.
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      const action = shortcutAction(toShortcutEvent(e), {
        otherDialogOpen: !!document.querySelector('.ant-modal-confirm'),
        dir,
      });
      if (!action) return;
      e.preventDefault();
      if (action === 'next') setIdx((i) => Math.min(i + 1, countRef.current - 1));
      else if (action === 'previous') setIdx((i) => Math.max(i - 1, 0));
      else saveDraftRef.current();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, dir]);

  /**
   * Liste des documents du lot pendant l'indexation. Uniquement de la lecture : le classement est
   * décidé en amont (type du lot) ou par les intercalaires QR, et seules les métadonnées se
   * saisissent. Le tableau ne sert donc qu'à choisir le document affiché dans la visionneuse.
   */
  const editColumns: TableColumnsType<DraftDoc> = [
    {
      title: '',
      key: 'view',
      width: 40,
      align: 'center',
      render: (_, __, i) => (
        <icons.view
          size={16}
          strokeWidth={2}
          aria-hidden
          style={{
            color: i === idx ? 'var(--ant-color-primary)' : 'var(--ant-color-text-quaternary)',
          }}
        />
      ),
    },
    {
      title: t('Document'),
      key: 'label',
      // Un vrai bouton : atteignable au clavier (Tab, Entrée, Espace) comme la ligne l'est à la souris.
      render: (_, r, i) => (
        <Button
          type="link"
          aria-current={i === idx ? 'true' : undefined}
          onClick={() => setIdx(i)}
          style={{ padding: 0, height: 'auto', whiteSpace: 'normal', textAlign: 'start' }}
        >
          {r.label}
        </Button>
      ),
    },
    {
      title: t('Type de document'),
      key: 'type',
      width: 190,
      render: (_, r) => (r.documentTypeId != null ? (typeLabel.get(r.documentTypeId) ?? '—') : '—'),
    },
    {
      title: t('Statut'),
      key: 'status',
      width: 120,
      render: (_, r) => <StatusBadge status={r.isArchived ? 'validated' : 'pending'} />,
    },
  ];

  const retryFields = (typeId: number | null) => loadFields(typeId);
  const fieldsFailure = (typeId: number | null) =>
    typeId != null && failedFieldTypes.includes(typeId) ? (
      <LoadFailure
        compact
        title={t('Les champs de ce type n’ont pas pu être chargés.')}
        onRetry={() => void retryFields(typeId)}
      />
    ) : null;

  // Pied d'actions. Sous 992 px il passe sous les deux panneaux empilés et reste collé au bas de
  // la fenêtre, pour que « Valider » ne se perde pas au bout d'une longue page.
  const footerStyle: CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: space.sm,
    paddingTop: space.sm,
    borderTop: '1px solid var(--ant-color-border-secondary)',
    ...(isWide
      ? {}
      : {
          position: 'sticky',
          bottom: 0,
          zIndex: 5,
          marginTop: space.md,
          paddingBottom: space.sm,
          background: 'var(--ant-color-bg-container)',
        }),
  };
  const footer = (
    <div style={footerStyle}>
      {!isSingle && draftDocs.length > 1 && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: space.md,
          }}
        >
          <Button
            icon={<icons.arrowLeft size={16} className="rtl:-scale-x-100" />}
            disabled={idx <= 0}
            onClick={() => go(-1)}
          >
            {t('Précédent')}
          </Button>
          <Text strong aria-live="polite">
            {t('Document {current} sur {total}', { current: idx + 1, total: draftDocs.length })}
          </Text>
          <Button
            icon={<icons.arrowRight size={16} className="rtl:-scale-x-100" />}
            iconPosition="end"
            disabled={idx >= draftDocs.length - 1}
            onClick={() => go(1)}
          >
            {t('Suivant')}
          </Button>
        </div>
      )}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: space.md,
          flexWrap: 'wrap',
        }}
      >
        <Text type="secondary">
          {isSingle
            ? validatedCount === 1
              ? t('Document validé')
              : t('Document à valider')
            : tn(validatedCount, '{done}/{total} validé', '{done}/{total} validés', {
                done: validatedCount,
                total: draftDocs.length,
              })}
          {dirty && (
            <Text type="warning" style={{ marginInlineStart: 10 }}>
              {t('• modifications non enregistrées')}
            </Text>
          )}
        </Text>
        <Space wrap>
          <Tooltip title={dirty ? '' : t('Aucune modification à enregistrer.')}>
            <span style={{ display: 'inline-block' }}>
              <Button loading={savingAll} disabled={!dirty} onClick={saveDraft}>
                {t('Enregistrer')}
              </Button>
            </span>
          </Tooltip>
          <Button type="primary" loading={savingAll} onClick={confirmValidateAll}>
            {validateLabel}
          </Button>
        </Space>
      </div>
    </div>
  );

  return (
    <Modal
      open={open}
      onCancel={attemptClose}
      maskClosable={false}
      footer={null}
      // Pleine largeur sous 768 px (une largeur en pourcentage n'est jamais relevée sur
      // mobile) ; 94 % inchangé au-dessus.
      width={{ xs: '100%', md: '94%' }}
      className="acq-readable"
      style={{ top: 16 }}
      title={
        <span className="da-display">
          {batchId != null
            ? tn(
                draftDocs.length,
                'Indexation du lot #{id} — {count} document',
                'Indexation du lot #{id} — {count} documents',
                { id: batchId },
              )
            : tn(
                draftDocs.length,
                'Indexation du lot — {count} document',
                'Indexation du lot — {count} documents',
              )}
        </span>
      }
      destroyOnHidden
    >
      <div
        style={
          isWide
            ? { height: 'calc(100vh - 130px)', display: 'flex', flexDirection: 'column' }
            : undefined
        }
      >
      <QrIncidentAlert incidents={qrIncidents ?? null} />
      <HiddenDocumentsAlert count={hiddenCount} />
      <Row gutter={16} style={isWide ? { flex: 1, minHeight: 0 } : undefined}>
        {/* Left: viewer of the selected document */}
        <Col
          xs={24}
          lg={13}
          style={{ height: isWide ? '100%' : '60vh', marginBottom: isWide ? 0 : 12 }}
        >
          <PdfViewer
            src={viewerUrl}
            loading={viewerLoading}
            style={{ minHeight: 200 }}
            empty={
              viewerError ? (
                <LoadFailure
                  compact
                  title={t('L’aperçu du document n’a pas pu être chargé.')}
                  onRetry={() => setViewerReload((n) => n + 1)}
                />
              ) : (
                <EmptyState compact icon="document" title={t('Aucun aperçu')} />
              )
            }
          />
        </Col>

        {/* Right: common form + per-document table + actions */}
        <Col xs={24} lg={11} style={{ height: isWide ? '100%' : 'auto' }}>
          <div
            style={{
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              gap: space.md,
            }}
          >
            {/* Une seule zone de défilement pour tout le panneau : les actions de validation
                restent ainsi toujours visibles en bas, quel que soit le nombre de champs. */}
            <div
              style={{
                flex: 1,
                minHeight: 0,
                overflow: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: space.md,
              }}
            >
              <Card
                size="small"
                title={
                  isSingle
                    ? t('Indexation du document')
                    : t('Indexation commune (appliquée à tous les documents)')
                }
              >
                {/* Classement : décidé à l'étape « Destination » par le type du lot (ou, en mode
                    QR, par les intercalaires). Rappelé ici pour vérification, jamais ressaisi. */}
                <ClassementLu
                  items={[
                    {
                      label: t('Type de document'),
                      value:
                        cmType != null ? (
                          (typeLabel.get(cmType) ?? '—')
                        ) : (
                          <Text type="secondary">{t('Plusieurs types dans ce lot')}</Text>
                        ),
                    },
                    {
                      label: t('Plan de classement'),
                      value:
                        cmPlan != null ? (
                          (planLabel.get(cmPlan) ?? '—')
                        ) : (
                          <Text type="secondary">—</Text>
                        ),
                    },
                    {
                      label: t('Dossier'),
                      value:
                        cmDossier != null ? (
                          dossierPath(cmDossier)
                        ) : (
                          <Text type="secondary">—</Text>
                        ),
                    },
                    {
                      label: t('Confidentialité'),
                      value:
                        cmConfidentialite != null ? (
                          (confidentialiteLabel.get(cmConfidentialite) ?? '—')
                        ) : (
                          <Text type="secondary">—</Text>
                        ),
                    },
                  ]}
                />

                {commonFields.length > 0 ? (
                  <div style={{ marginTop: 14 }}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'baseline',
                        gap: space.sm,
                        marginBottom: space.sm,
                      }}
                    >
                      <Text strong style={{ fontSize: fontSize.sm }}>
                        {t('Champs du type « {type} »', { type: typeLabel.get(cmType!) ?? '' })}
                      </Text>
                      <Text type="secondary" style={{ fontSize: fontSize.xs }}>
                        {tn(commonFields.length, '{count} champ', '{count} champs')}
                      </Text>
                    </div>
                    <MetaDataFields
                      fields={commonFields}
                      values={cmMeta}
                      onChange={(metaDataId, value) => {
                        setCmMeta((prev) => ({ ...prev, [metaDataId]: value }));
                        if (isSingle) updateRowMeta(0, metaDataId, value);
                      }}
                    />
                    {!isSingle && (
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'flex-end',
                          alignItems: 'center',
                          gap: 10,
                          marginTop: 10,
                        }}
                      >
                        <Text type="secondary" style={{ fontSize: fontSize.xs }}>
                          {t('Un champ laissé vide n’est pas modifié.')}
                        </Text>
                        <Button icon={<icons.check size={16} />} onClick={applyCommonToAll}>
                          {t('Appliquer à tous')}
                        </Button>
                      </div>
                    )}
                  </div>
                ) : (
                  cmType != null &&
                  (fieldsFailure(cmType) ??
                    (fieldsByType[cmType] !== undefined && (
                      <Text
                        type="secondary"
                        style={{ fontSize: fontSize.xs, display: 'block', marginTop: space.md }}
                      >
                        {t('Ce type de document n’attend aucun champ supplémentaire.')}
                      </Text>
                    )))
                )}
              </Card>

              {!isSingle && (
                <Card size="small" title={t('Documents du lot')} styles={{ body: { padding: 0 } }}>
                  <Table<DraftDoc>
                    rowKey="documentId"
                    dataSource={draftDocs}
                    columns={editColumns}
                    size="small"
                    pagination={false}
                    scroll={{ x: 'max-content' }}
                    rowClassName={(_, i) => (i === idx ? 'ant-table-row-selected' : '')}
                    onRow={(_, i) => ({
                      onClick: () => setIdx(i ?? 0),
                      style: { cursor: 'pointer' },
                    })}
                  />
                </Card>
              )}

              {/* Métadonnées du document sélectionné : trop nombreuses et trop variées pour tenir
                  en colonnes du tableau, elles se saisissent ici, en face de l'aperçu du PDF. */}
              {!isSingle && currentFields.length > 0 && (
                <Card
                  size="small"
                  title={
                    <span>
                      {t('Champs du document {current}/{total}', {
                        current: idx + 1,
                        total: draftDocs.length,
                      })}
                      <Text type="secondary" style={{ fontWeight: 400, marginInlineStart: 6 }}>
                        — {typeLabel.get(currentDoc!.documentTypeId!) ?? ''}
                      </Text>
                    </span>
                  }
                >
                  <MetaDataFields
                    size="small"
                    fields={currentFields}
                    values={currentDoc!.metaValues}
                    onChange={(metaDataId, value) => updateRowMeta(idx, metaDataId, value)}
                  />
                </Card>
              )}
              {!isSingle && currentFields.length === 0 && currentTypeId !== cmType
                ? fieldsFailure(currentTypeId)
                : null}
            </div>

            {isWide && footer}
          </div>
        </Col>
      </Row>
      </div>
      {!isWide && footer}
    </Modal>
  );
}
