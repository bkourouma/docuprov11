'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Alert,
  App,
  Button,
  Card,
  Row,
  Col,
  Select,
  Space,
  Steps,
  Table,
  Tooltip,
  TreeSelect,
  Typography,
  Upload,
} from 'antd';
import type { TableColumnsType, UploadFile } from 'antd';
import { apiJson, apiUploadChunked, errorMessage } from '../lib/api';
import { documentTypeSettingsApi } from '../lib/archives';
import { filterByLabel, filterByTitle } from '../lib/filters';
import { PageHeader } from '../components/PageHeader';
import { EmptyState } from '../components/EmptyState';
import { FormField } from '../components/FieldLabel';
import { LoadFailure } from '../components/LoadFailure';
import { StatusBadge } from '../components/StatusBadge';
import { StatusTile } from '../components/StatusTile';
import { BatchPipeline } from '../components/BatchPipeline';
import { useNotify } from '../components/feedback';
import { icons } from '../theme/icons';
import { fontSize } from '../theme/tokens';
import { useT } from '../i18n/LocaleProvider';
import { IndexationModal, type BatchDoc, type DocFile } from './IndexationModal';
import { indexOfDocument } from './indexation-logic';
import { batchFinalized, hiddenDocumentCount } from './hidden-documents';
import { qrIncidents, type BatchQrFields } from './qr-incidents';
import { QrIncidentAlert } from './QrIncidentAlert';
import { HiddenDocumentsAlert } from './HiddenDocumentsAlert';
import {
  CREATE_FAILED,
  RELAUNCH_GRACE_TURNS,
  SEND_FAILED,
  createBatchToken,
  failureCause,
  failureText,
  pipelinePhase,
  pollBatch,
} from './batch-flow';

const { Text } = Typography;

interface Batch {
  batchId: number;
  dossierId: number | null;
  status: number;
}
interface BatchStatus extends BatchQrFields {
  status: number;
  fileCount: number;
  documentCount: number;
  processedFiles: number;
  useIntercalaires?: boolean;
  failureReason?: 'locked-documents';
}
interface DocTypeRow {
  documentTypeId: number;
  label: string;
}

/** Ligne de référentiel hiérarchique (plans, dossiers) : sert à reconstituer un chemin lisible. */
interface TreeRow {
  parentId: number | null;
  label: string;
  code?: string | null;
}

interface TreeOpt {
  value: number;
  title: string;
  children?: TreeOpt[];
}

/** Arborescence antd (TreeSelect) depuis une liste plate reliée par `parentId`. */
function buildTree<T extends { parentId: number | null }>(
  rows: T[],
  idOf: (r: T) => number,
  titleOf: (r: T) => string,
): TreeOpt[] {
  const byId = new Map<number, TreeOpt>();
  rows.forEach((r) => byId.set(idOf(r), { value: idOf(r), title: titleOf(r) }));
  const roots: TreeOpt[] = [];
  rows.forEach((r) => {
    const node = byId.get(idOf(r))!;
    const parent = r.parentId != null ? byId.get(r.parentId) : undefined;
    if (parent) (parent.children ??= []).push(node);
    else roots.push(node);
  });
  return roots;
}

export default function AcquisitionPage() {
  const { message } = App.useApp();
  const notify = useNotify();
  const { t, tn, format } = useT();

  /** Les 4 étapes du wizard : 2 de préparation (pilotées par `wizardStep`) + 2 automatiques
   * (Traitement/Indexation, pilotées par le statut du lot une fois créé). */
  const stepItems = useMemo(
    () => [
      { title: t('Destination') },
      { title: t('Fichiers') },
      { title: t('Traitement') },
      { title: t('Indexation') },
    ],
    [t],
  );

  // --- referentials (loaded once) ---
  const [docTypes, setDocTypes] = useState<DocTypeRow[]>([]);
  const [plans, setPlans] = useState<(TreeRow & { planId: number })[]>([]);
  const [dossiers, setDossiers] = useState<(TreeRow & { dossierId: number })[]>([]);
  const [confidentialites, setConfidentialites] = useState<
    { confidentialiteId: number; label: string }[]
  >([]);
  // Les listes de choix ont-elles pu être lues ? Un échec se dit (et se relance) au lieu de
  // laisser un champ « Type » vide et muet.
  const [refsFailed, setRefsFailed] = useState(false);
  const [refsLoading, setRefsLoading] = useState(true);
  // Le paramétrage du type choisi (dossier, plan, confidentialité par défaut) a-t-il pu être lu ?
  const [defaultsFailed, setDefaultsFailed] = useState(false);

  // --- setup phase ---
  // Type de document du lot, choisi EN AMONT : il commande la destination (dossier + plan lus dans
  // le paramétrage du type) et les champs de métadonnées proposés à l'indexation.
  const [batchTypeId, setBatchTypeId] = useState<number | null>(null);
  // Dossier et plan du lot : déduits du type, plus jamais saisis à la main sur cet écran.
  const [defaultPlanId, setDefaultPlanId] = useState<number | null>(null);
  const [dossierId, setDossierId] = useState<number | null>(null);
  // Confidentialité du lot : préremplie depuis le paramétrage du type, corrigeable ici — même
  // logique que `dossierId`/`defaultPlanId` (écrase le défaut du type au worker, cf. acquisition.processor.ts).
  const [confidentialiteId, setConfidentialiteId] = useState<number | null>(null);
  const [files, setFiles] = useState<UploadFile[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // D'où vient l'erreur : l'envoi des fichiers d'un lot créé, ou la création du lot lui-même.
  const [errorKind, setErrorKind] = useState<'send' | 'create' | null>(null);
  // Mode d'acquisition : false = normal (tous les fichiers → 1 document) ; true = ancien système QR + OCR.
  // Figé à `false` depuis le 2026-09-16 — le sélecteur a été retiré de l'écran. La valeur reste une
  // variable (et non une constante littérale) pour que les branches « avec intercalaires » restent
  // typées `boolean` et compilent telles quelles : rétablir le choix ne demande que de rendre le
  // setter au `useState`.
  const [useIntercalaires] = useState(false);
  // Étape courante du wizard de préparation (0 Destination — mode inclus, 1 Fichiers).
  const [wizardStep, setWizardStep] = useState(0);

  // --- batch ---
  const [batch, setBatch] = useState<Batch | null>(null);
  const [status, setStatus] = useState<BatchStatus | null>(null);
  const [documents, setDocuments] = useState<BatchDoc[]>([]);
  // Progression du téléversement (envoi par paquets) : la barre avance pendant l'upload, avant
  // que le polling du traitement ne prenne le relais.
  const [uploading, setUploading] = useState(false);
  const [uploadedFiles, setUploadedFiles] = useState(0);
  // Le suivi du traitement s'est arrêté sans réponse : délai dépassé, ou serveur injoignable.
  const [pollIssue, setPollIssue] = useState<'timeout' | 'network' | null>(null);
  // Open the indexation viewer only once per batch (so closing it doesn't immediately reopen it).
  const autoOpenedBatchRef = useRef<number | null>(null);
  // Jeton de suivi : « Nouveau lot » ou la sortie de l'écran l'invalident, et un suivi (ou un
  // envoi) d'un lot précédent ne met alors plus l'écran à jour.
  const tokenRef = useRef(createBatchToken());
  useEffect(() => {
    const token = tokenRef.current;
    return () => token.stop();
  }, []);

  // --- indexation modal ---
  const [modalOpen, setModalOpen] = useState(false);
  const [modalStart, setModalStart] = useState(0);

  const loadRefs = useCallback(async () => {
    setRefsLoading(true);
    try {
      const [dt, pl, ds, conf] = await Promise.all([
        apiJson<DocTypeRow[]>('/referentials/document-types'),
        apiJson<(TreeRow & { planId: number })[]>('/referentials/plans'),
        apiJson<(TreeRow & { dossierId: number })[]>('/referentials/dossiers'),
        apiJson<{ confidentialiteId: number; label: string }[]>('/referentials/confidentialites'),
      ]);
      setDocTypes(dt);
      setPlans(pl);
      setDossiers(ds);
      setConfidentialites(conf);
      setRefsFailed(false);
    } catch {
      setRefsFailed(true);
    } finally {
      setRefsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRefs();
  }, [loadRefs]);

  const typeOptions = useMemo(
    () => docTypes.map((d) => ({ value: d.documentTypeId, label: d.label })),
    [docTypes],
  );
  const typeLabel = useMemo(
    () => new Map(docTypes.map((d) => [d.documentTypeId, d.label])),
    [docTypes],
  );
  const planLabel = useMemo(() => new Map(plans.map((p) => [p.planId, p.label])), [plans]);
  const planTree = useMemo(
    () =>
      buildTree(
        plans,
        (p) => p.planId,
        (p) => p.label,
      ),
    [plans],
  );
  const confidentialiteLabel = useMemo(
    () => new Map(confidentialites.map((c) => [c.confidentialiteId, c.label])),
    [confidentialites],
  );

  /**
   * Chemin complet d'un dossier (« Direction et gouvernance › Instances et réunions »). Le seul
   * libellé serait ambigu : deux dossiers homonymes peuvent vivre sous deux grands dossiers
   * différents.
   */
  const dossierPath = useCallback(
    (targetId: number): string => {
      const byId = new Map(dossiers.map((d) => [d.dossierId, d]));
      const parts: string[] = [];
      let cur = byId.get(targetId);
      while (cur) {
        parts.unshift(cur.label);
        cur = cur.parentId != null ? byId.get(cur.parentId) : undefined;
      }
      return parts.join(' › ');
    },
    [dossiers],
  );

  const dossierTree = useMemo(
    () =>
      buildTree(
        dossiers,
        (d) => d.dossierId,
        (d) => d.label,
      ),
    [dossiers],
  );

  /**
   * Choix du type en amont : il précharge le dossier et le plan de classement PAR DÉFAUT
   * (paramétrage du type, écran « Paramétrage des types de documents »), que l'utilisateur peut
   * ensuite corriger dans les selects dédiés. Les champs de métadonnées du type sont chargés par
   * la fenêtre d'indexation, dès que les documents du lot existent.
   */
  const onPickBatchType = useCallback(async (value: number | null) => {
    setBatchTypeId(value);
    setDefaultPlanId(null);
    setDossierId(null);
    setConfidentialiteId(null);
    setDefaultsFailed(false);
    if (value == null) return;
    try {
      const defaults = await documentTypeSettingsApi.defaults(value);
      setDefaultPlanId(defaults?.planId ?? null);
      setDossierId(defaults?.dossierId ?? null);
      setConfidentialiteId(defaults?.confidentialiteId ?? null);
    } catch {
      // Paramétrage illisible : on le dit, avec « Réessayer » (la destination reste choisissable à la main).
      setDefaultsFailed(true);
    }
  }, []);

  /**
   * Lit le statut du lot ; quand il est prêt, charge aussi ses documents AVANT de l'annoncer
   * (sinon l'écran montrerait un instant « Aucun document produit »). Un échec de lecture des
   * documents est une erreur de suivi : le sondage réessaie, puis le dit.
   */
  const fetchBatchStatus = useCallback(async (batchId: number, token: number) => {
    const s = await apiJson<BatchStatus>(`/batches/${batchId}`);
    if (s.status === 1) {
      const docs = await apiJson<BatchDoc[]>(`/batches/${batchId}/documents`);
      if (tokenRef.current.isCurrent(token)) setDocuments(docs);
    }
    return s;
  }, []);

  /**
   * Attend la fin du traitement. Gros lots (jusqu'à ~200 fichiers) : la fusion + la file d'attente
   * peuvent durer plusieurs minutes, donc ≈ 30 min d'attente avant de le dire. Délai dépassé ou
   * erreurs réseau répétées sont rendus visibles (`pollIssue`) au lieu d'être avalés. Le suivi
   * s'arrête dès que son `token` n'est plus le courant (nouveau lot, écran quitté).
   */
  const followBatch = useCallback(
    async (batchId: number, token: number, opts?: { relaunched?: boolean }) => {
      const stale = () => !tokenRef.current.isCurrent(token);
      setPollIssue(null);
      const out = await pollBatch<BatchStatus>({
        fetchStatus: () => fetchBatchStatus(batchId, token),
        onStatus: (s) => {
          if (!stale()) setStatus(s);
        },
        sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
        isCancelled: stale,
        failedGraceTurns: opts?.relaunched ? RELAUNCH_GRACE_TURNS : 0,
      });
      if (stale()) return out;
      if (out.kind === 'timeout') setPollIssue('timeout');
      else if (out.kind === 'network') setPollIssue('network');
      return out;
    },
    [fetchBatchStatus],
  );

  const onSubmit = useCallback(async () => {
    const token = tokenRef.current.start();
    const current = () => tokenRef.current.isCurrent(token);
    setBusy(true);
    setError(null);
    setErrorKind(null);
    setPollIssue(null);
    let created: Batch | null = null;
    try {
      // En mode « avec intercalaires », le dossier et le plan viennent des intercalaires QR (pas
      // de pré-sélection). Le type part avec le lot : c'est le serveur qui classe les documents à
      // leur création, et l'indexation n'acceptera plus que les métadonnées.
      const body = {
        dossierId: useIntercalaires ? undefined : (dossierId ?? undefined),
        documentTypeId: batchTypeId ?? undefined,
        planId: useIntercalaires ? undefined : (defaultPlanId ?? undefined),
        confidentialiteId: useIntercalaires ? undefined : (confidentialiteId ?? undefined),
        useIntercalaires,
      };
      created = await apiJson<Batch>('/batches', {
        method: 'POST',
        body: JSON.stringify(body),
      });
      if (!current()) return;
      setBatch(created);
      setStatus({ status: 0, fileCount: files.length, documentCount: 0, processedFiles: 0 });

      // Envoi par petits paquets séquentiels (gros lots : 200 PDF et au-delà) pour éviter
      // une requête multipart géante qui se fait couper ("Request aborted").
      // `onProgress` fait avancer la barre pendant l'envoi (sinon elle resterait figée).
      const pdfs = files.map((f) => f.originFileObj).filter(Boolean) as File[];
      setUploading(true);
      setUploadedFiles(0);
      await apiUploadChunked(`/batches/${created.batchId}/files`, pdfs, {
        onProgress: (sent) => {
          if (current()) setUploadedFiles(sent);
        },
      });
      if (!current()) return;
      setUploading(false);
      notify.success(
        useIntercalaires
          ? t('Lot téléversé, découpage QR + OCR en cours…')
          : t('Lot téléversé, chargement des documents en cours…'),
      );
      // Un traitement en échec (statut 2) s'affiche dans la carte du lot, avec sa relance.
      await followBatch(created.batchId, token);
    } catch (e) {
      // « Nouveau lot » est passé entre-temps : cette erreur n'est plus celle de l'écran.
      if (!current()) return;
      // Avant la création du lot, l'erreur s'affiche à l'étape « Fichiers » ; après, dans la carte
      // du lot. Si la création échoue alors qu'un envoi précédent avait déjà échoué, l'erreur
      // s'affiche dans la carte de l'ancien lot, qui reste incomplet.
      setError(
        errorMessage(
          e,
          created ? t(SEND_FAILED) : t(CREATE_FAILED),
          t,
        ),
      );
      setErrorKind(created ? 'send' : 'create');
    } finally {
      if (current()) {
        setUploading(false);
        setBusy(false);
      }
    }
  }, [
    dossierId,
    defaultPlanId,
    confidentialiteId,
    batchTypeId,
    files,
    useIntercalaires,
    followBatch,
    notify,
    t,
  ]);

  /**
   * Relance le traitement du MÊME lot (les fichiers déjà envoyés sont conservés côté serveur :
   * `POST /batches/{id}/reprocess`, sans doublon). Rien n'est renvoyé et aucun lot n'est créé.
   */
  const onRelaunch = useCallback(async () => {
    if (!batch) return;
    const token = tokenRef.current.start();
    const current = () => tokenRef.current.isCurrent(token);
    setBusy(true);
    try {
      await apiJson(`/batches/${batch.batchId}/reprocess`, { method: 'POST' });
      if (!current()) return;
      setStatus((s) => ({
        fileCount: s?.fileCount ?? files.length,
        documentCount: 0,
        processedFiles: 0,
        useIntercalaires: s?.useIntercalaires,
        status: 0,
      }));
      await followBatch(batch.batchId, token, { relaunched: true });
    } catch (e) {
      if (current()) notify.error(e, t('La relance du traitement a échoué.'));
    } finally {
      if (current()) setBusy(false);
    }
  }, [batch, files.length, followBatch, notify, t]);

  /** Reprend le suivi d'un lot dont l'attente s'est arrêtée (délai dépassé ou serveur injoignable). */
  const onRecheck = useCallback(async () => {
    if (!batch) return;
    const token = tokenRef.current.start();
    setBusy(true);
    try {
      await followBatch(batch.batchId, token);
    } finally {
      if (tokenRef.current.isCurrent(token)) setBusy(false);
    }
  }, [batch, followBatch]);

  const reset = () => {
    // Arrête le suivi et l'envoi du lot précédent : plus aucun ne met l'écran à jour.
    tokenRef.current.stop();
    setBusy(false);
    setErrorKind(null);
    setBatch(null);
    setStatus(null);
    setDocuments([]);
    setFiles([]);
    setError(null);
    setPollIssue(null);
    setUploading(false);
    setUploadedFiles(0);
    // Vide aussi les champs de l'étape « Téléversement » (sinon ils restent remplis au lot suivant).
    setBatchTypeId(null);
    setDefaultPlanId(null);
    setDossierId(null);
    setDefaultsFailed(false);
    setWizardStep(0);
    autoOpenedBatchRef.current = null;
  };

  // En mode « avec intercalaires », le type, le dossier ET le plan proviennent des intercalaires
  // QR : rien n'est requis ici. En mode normal (fusion), le type du lot précharge des valeurs par
  // défaut (paramétrage du type), mais dossier et plan restent modifiables et doivent être
  // renseignés avant de continuer.
  const destinationOk =
    useIntercalaires || (batchTypeId != null && dossierId != null && defaultPlanId != null);
  const filesOk = files.length > 0;
  const canSubmit = filesOk && destinationOk;
  const destinationHint =
    batchTypeId == null
      ? t('Choisissez le type de document.')
      : dossierId == null
        ? t('Choisissez le dossier de destination.')
        : t('Choisissez le plan de classement.');
  const submitHint = canSubmit
    ? ''
    : files.length === 0
      ? t('Ajoutez au moins un fichier PDF.')
      : destinationHint;

  const openModal = (startIndex = 0) => {
    setModalStart(startIndex);
    setModalOpen(true);
  };
  const closeModal = useCallback(() => setModalOpen(false), []);

  const validatedCount = documents.filter((d) => d.isArchived).length;
  // Documents du lot que ce compte ne peut pas ouvrir : seul leur nombre est dit.
  const hiddenCount = hiddenDocumentCount(status, documents.length);
  const processing = status != null && status.status === 0;
  const ready = status != null && status.status === 1;
  const failed = status != null && status.status === 2;
  // L'envoi des fichiers a échoué APRÈS la création du lot : le lot existe mais reste incomplet.
  const sendFailed = batch != null && error != null;
  // Message du suivi de progression : un échec d'envoi ne se dit pas « échec du traitement ».
  const pipelineFailure = sendFailed ? t(SEND_FAILED) : undefined;
  // La cause à ajouter sous le titre de l'alerte (sans répéter la phrase du suivi).
  const sendCause = failureCause(error);
  const stalled = pollIssue != null;

  const phase = pipelinePhase({ sendFailed, failed, ready, uploading, processing });

  // As soon as processing finishes and at least one document was produced, open the
  // indexation viewer automatically (once per batch) — no extra click required.
  useEffect(() => {
    if (ready && batch && documents.length > 0 && autoOpenedBatchRef.current !== batch.batchId) {
      autoOpenedBatchRef.current = batch.batchId;
      openModal(0);
    }
  }, [ready, batch, documents.length]);

  // When every document has been validated the acquisition is finalized: close the viewer
  // and return to the upload form so the next batch can be started.
  useEffect(() => {
    if (
      batch &&
      batchFinalized({
        ready,
        visible: documents.length,
        validated: validatedCount,
        hidden: hiddenCount,
      })
    ) {
      message.success(t('Acquisition finalisée — prêt pour un nouveau lot.'));
      closeModal();
      reset();
    }
  }, [ready, batch, documents.length, validatedCount, hiddenCount]);

  const columns: TableColumnsType<BatchDoc> = [
    {
      title: t('Document'),
      dataIndex: 'label',
      key: 'label',
      // Le rang est cherché dans tout le lot : l'index de la ligne n'est que celui de la page affichée.
      render: (_, r) => (
        <Button
          type="link"
          onClick={() => openModal(Math.max(0, indexOfDocument(documents, r.documentId)))}
          style={{ padding: 0, height: 'auto', whiteSpace: 'normal', textAlign: 'start' }}
        >
          {r.label}
        </Button>
      ),
    },
    {
      title: t('Type'),
      dataIndex: 'documentTypeId',
      key: 'type',
      width: 200,
      render: (v: number | null) => (v != null ? (typeLabel.get(v) ?? '—') : '—'),
    },
    {
      title: t('Pages'),
      dataIndex: 'file',
      key: 'pages',
      width: 90,
      align: 'center',
      render: (f: DocFile | null) => (f?.pageCount != null ? format.number(f.pageCount) : '—'),
    },
    {
      title: t('Statut'),
      dataIndex: 'isArchived',
      key: 'status',
      width: 150,
      render: (v: boolean) => <StatusBadge status={v ? 'validated' : 'pending'} />,
    },
  ];

  const totalBytes = files.reduce((sum, f) => sum + (f.size ?? 0), 0);

  return (
    <div className="acq-readable" style={{ maxWidth: 820, margin: '0 auto' }}>
      <PageHeader title={t('Acquisition par lot')} />

      <Steps
        size="small"
        style={{ marginBottom: 24 }}
        current={batch ? (ready ? 3 : 2) : wizardStep}
        status={failed || sendFailed ? 'error' : undefined}
        items={stepItems}
      />

      {!batch && (
        <Card>
          {/* Étape 1/2 — Destination.
              Le choix du mode d'acquisition n'est plus proposé (2026-09-16) : l'acquisition se
              fait toujours SANS intercalaire. Le mode QR + OCR reste entièrement implémenté côté
              worker et pilotable par l'API — seul le sélecteur disparaît de l'écran. Le rétablir
              tient au retour de ce bloc et d'un `ModeOptionCard`, tous deux dans l'historique. */}
          {wizardStep === 0 && (
            <Space direction="vertical" size="large" style={{ width: '100%' }}>
              <div>
                <Typography.Title level={5} style={{ marginTop: 0 }}>
                  {t('Quels documents allez-vous numériser ?')}
                </Typography.Title>
                {useIntercalaires && (
                  <Text type="secondary">
                    {t(
                      'Type de repli, utilisé pour les documents dont l’intercalaire QR n’indique pas le type.',
                    )}
                  </Text>
                )}
                <div style={{ marginTop: 8 }}>
                  {refsFailed ? (
                    <LoadFailure
                      compact
                      title={t('Les listes de choix n’ont pas pu être chargées.')}
                      onRetry={loadRefs}
                    />
                  ) : (
                    <FormField label={t('Type de document')} required={!useIntercalaires}>
                      <Select
                        style={{ width: '100%' }}
                        value={batchTypeId ?? undefined}
                        onChange={(v) => void onPickBatchType((v as number) ?? null)}
                        options={typeOptions}
                        loading={refsLoading}
                        allowClear
                        showSearch
                        filterOption={filterByLabel}
                        placeholder={t('Sélectionnez le type de document du lot')}
                      />
                    </FormField>
                  )}
                </div>
              </div>

              {useIntercalaires ? (
                <Alert
                  type="info"
                  showIcon
                  message={t('Destination déterminée par les intercalaires')}
                  description={t(
                    'En mode « avec intercalaires », le dossier de destination et le plan de classement de chaque document sont déterminés automatiquement par la lecture de ses intercalaires QR.',
                  )}
                />
              ) : batchTypeId == null ? null : (
                <>
                  {defaultsFailed && (
                    <LoadFailure
                      compact
                      title={t('Le paramétrage de ce type n’a pas pu être chargé.')}
                      onRetry={() => onPickBatchType(batchTypeId)}
                    />
                  )}
                  {!defaultsFailed && dossierId == null && defaultPlanId == null && (
                    // Type sans paramétrage : rien à préremplir, mais la destination reste
                    // choisissable à la main ci-dessous.
                    <Alert
                      type="info"
                      showIcon
                      style={{ marginBottom: 12 }}
                      message={t('Ce type de document n’est pas paramétré')}
                      description={
                        <>
                          {t(
                            'Aucun dossier ni plan par défaut n’est associé au type « {type} ». Choisissez-les ci-dessous, ou paramétrez le type pour la prochaine fois :',
                            { type: typeLabel.get(batchTypeId) ?? '' },
                          )}{' '}
                          <Link href="/admin/archives/parametrage-types">
                            {t('Paramétrage des types de documents')}
                          </Link>
                        </>
                      }
                    />
                  )}
                  <Row gutter={[12, 12]}>
                    <Col xs={24} md={8}>
                      <FormField label={t('Dossier de destination')} required>
                        <TreeSelect
                          style={{ width: '100%' }}
                          value={dossierId ?? undefined}
                          onChange={(v) => setDossierId((v as number) ?? null)}
                          treeData={dossierTree}
                          treeDefaultExpandAll
                          allowClear
                          showSearch
                          filterTreeNode={filterByTitle}
                          placeholder={t('Sélectionnez le dossier de destination')}
                        />
                      </FormField>
                    </Col>
                    <Col xs={24} md={8}>
                      <FormField label={t('Plan de classement')} required>
                        <TreeSelect
                          style={{ width: '100%' }}
                          value={defaultPlanId ?? undefined}
                          onChange={(v) => setDefaultPlanId((v as number) ?? null)}
                          treeData={planTree}
                          treeDefaultExpandAll
                          allowClear
                          showSearch
                          filterTreeNode={filterByTitle}
                          placeholder={t('Sélectionnez le plan de classement')}
                        />
                      </FormField>
                    </Col>
                    <Col xs={24} md={8}>
                      {/* Préremplie depuis le paramétrage du type, mais modifiable ici — comme
                          le dossier et le plan ci-dessus (écrase le défaut du type au worker). */}
                      <FormField label={t('Confidentialité')}>
                        <Select
                          style={{ width: '100%' }}
                          value={confidentialiteId ?? undefined}
                          onChange={(v) => setConfidentialiteId((v as number) ?? null)}
                          options={confidentialites.map((c) => ({
                            value: c.confidentialiteId,
                            label: c.label,
                          }))}
                          allowClear
                          showSearch
                          filterOption={filterByLabel}
                          placeholder={t('Aucune — non paramétrée pour ce type')}
                        />
                      </FormField>
                    </Col>
                  </Row>
                </>
              )}

              <div style={{ textAlign: 'end' }}>
                <Tooltip title={destinationOk ? '' : destinationHint}>
                  <span>
                    <Button
                      type="primary"
                      disabled={!destinationOk}
                      onClick={() => setWizardStep(1)}
                      icon={<icons.arrowRight size={16} className="rtl:-scale-x-100" />}
                      iconPosition="end"
                    >
                      {t('Continuer')}
                    </Button>
                  </span>
                </Tooltip>
              </div>
            </Space>
          )}

          {/* Étape 2/2 — Fichiers et lancement */}
          {wizardStep === 1 && (
            <Space direction="vertical" size="large" style={{ width: '100%' }}>
              <Typography.Title level={5} style={{ marginTop: 0 }}>
                {t('Ajoutez les fichiers scannés')}
              </Typography.Title>

              <Upload.Dragger
                multiple
                accept="application/pdf"
                beforeUpload={() => false}
                fileList={files}
                onChange={({ fileList }) => {
                  const pdfs = fileList.filter((f) =>
                    f.type ? f.type === 'application/pdf' : f.name.toLowerCase().endsWith('.pdf'),
                  );
                  if (pdfs.length !== fileList.length) {
                    message.error(t('Seuls les fichiers PDF sont acceptés.'));
                  }
                  setFiles(pdfs);
                }}
              >
                <p className="ant-upload-drag-icon" style={{ color: 'var(--ant-color-primary)' }}>
                  <icons.upload size={40} strokeWidth={1.5} />
                </p>
                <p style={{ fontWeight: 600 }}>{t('Glissez-déposez vos PDF ici')}</p>
                <p style={{ color: 'var(--ant-color-text-tertiary)', fontSize: fontSize.sm }}>
                  {t('ou cliquez pour les sélectionner — format PDF uniquement')}
                </p>
              </Upload.Dragger>
              {files.length > 0 && (
                <Text type="secondary" style={{ fontSize: fontSize.xs }}>
                  {tn(files.length, 'Un fichier sélectionné · {size}', '{count} fichiers sélectionnés · {size}', {
                    size: format.fileSize(totalBytes),
                  })}
                </Text>
              )}

              {error && <Alert type="error" showIcon message={failureText(error, t)} />}

              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <Button
                  onClick={() => setWizardStep(0)}
                  icon={<icons.arrowLeft size={16} className="rtl:-scale-x-100" />}
                >
                  {t('Précédent')}
                </Button>
                <Tooltip title={submitHint}>
                  <span style={{ display: 'inline-block' }}>
                    <Button
                      type="primary"
                      disabled={!canSubmit}
                      loading={busy}
                      onClick={onSubmit}
                      icon={<icons.scan size={18} />}
                    >
                      {t('Lancer le traitement')}
                    </Button>
                  </span>
                </Tooltip>
              </div>
            </Space>
          )}
        </Card>
      )}

      {batch && (
        <Card
          title={t('Lot #{id}', { id: batch.batchId })}
          extra={
            <Space>
              {ready && documents.length > 0 && (
                <Button type="primary" icon={<icons.edit size={16} />} onClick={() => openModal(0)}>
                  {t('Indexer / Valider')}
                </Button>
              )}
              <Button icon={<icons.add size={16} />} onClick={reset}>
                {t('Nouveau lot')}
              </Button>
            </Space>
          }
        >
          {/* L'envoi des fichiers a échoué : le lot existe mais reste incomplet. L'API n'a pas de
              reprise d'envoi : renvoyer les fichiers CRÉE un nouveau lot, et le dit. */}
          {sendFailed && (
            <>
              <BatchPipeline
                phase={phase}
                processed={uploadedFiles}
                documentCount={0}
                fileCount={status?.fileCount || files.length}
                showQrStages={status?.useIntercalaires ?? useIntercalaires}
                failureMessage={pipelineFailure}
              />
              <Alert
                type="error"
                showIcon
                role="alert"
                message={
                  errorKind === 'create'
                    ? t('La création du nouveau lot a échoué')
                    : t('Le lot #{id} reste incomplet', { id: batch.batchId })
                }
                description={
                  errorKind === 'create'
                    ? `${sendCause}${t('Le lot #{id} reste incomplet : renvoyez les fichiers pour réessayer.', { id: batch.batchId })}`
                    : `${sendCause}${t('Renvoyer les fichiers crée un nouveau lot.')}`
                }
                style={{ margin: '16px 0' }}
              />
              <Button
                type="primary"
                loading={busy}
                icon={<icons.refresh size={16} />}
                onClick={onSubmit}
              >
                {t('Renvoyer dans un nouveau lot')}
              </Button>
            </>
          )}

          {/* Suivi interrompu : délai dépassé ou serveur injoignable. Le lot, lui, existe toujours. */}
          {!sendFailed && stalled && (
            <>
              <Alert
                type="warning"
                showIcon
                role="alert"
                message={
                  pollIssue === 'timeout'
                    ? t('Le traitement dépasse le délai prévu')
                    : t('Le suivi du traitement est interrompu')
                }
                description={
                  pollIssue === 'timeout'
                    ? t(
                        'Le lot est toujours en cours de traitement ou bloqué dans la file d’attente. Vérifiez son état, ou revenez plus tard.',
                      )
                    : t(
                        'Le serveur ne répond pas. Le traitement du lot se poursuit peut-être : vérifiez son état.',
                      )
                }
                style={{ marginBottom: 16 }}
              />
              <Button type="primary" loading={busy} onClick={onRecheck}>
                {t('Vérifier l’état')}
              </Button>
            </>
          )}

          {!sendFailed && !stalled && (processing || busy) && !failed && (
            <BatchPipeline
              phase={phase}
              processed={uploading ? uploadedFiles : (status?.processedFiles ?? 0)}
              documentCount={status?.documentCount ?? 0}
              fileCount={status?.fileCount || files.length}
              showQrStages={status?.useIntercalaires ?? useIntercalaires}
            />
          )}

          {!sendFailed && !stalled && failed && (
            <>
              <BatchPipeline
                phase={phase}
                processed={status?.processedFiles ?? 0}
                documentCount={status?.documentCount ?? 0}
                fileCount={status?.fileCount || files.length}
                showQrStages={status?.useIntercalaires ?? useIntercalaires}
                failureMessage={t('Le traitement du lot a échoué.')}
              />
              <Text type="secondary" style={{ display: 'block', margin: '16px 0' }}>
                {status?.failureReason === 'locked-documents'
                  ? t(
                      'Un document de ce lot est gelé, épuré ou en prêt : aucun document n’a été supprimé. La relance sera possible quand tous les documents du lot seront disponibles.',
                    )
                  : t(
                      'Une erreur est survenue pendant le chargement des documents. Vous pouvez relancer le traitement. Les fichiers déjà envoyés sont conservés : la relance reprend ce même lot.',
                    )}
              </Text>
              <Space>
                <Button
                  type="primary"
                  loading={busy}
                  disabled={busy}
                  icon={<icons.refresh size={16} />}
                  onClick={onRelaunch}
                >
                  {t('Relancer le traitement')}
                </Button>
              </Space>
            </>
          )}

          {ready && (
            <>
              <QrIncidentAlert incidents={qrIncidents(status)} />
              <HiddenDocumentsAlert count={hiddenCount} />
              <Row gutter={12} style={{ marginBottom: 16 }}>
                <Col xs={12} sm={8} md={6}>
                  <StatusTile
                    tone="info"
                    label={t('Documents produits')}
                    value={documents.length + hiddenCount}
                    icon="document"
                  />
                </Col>
                <Col xs={12} sm={8} md={6}>
                  <StatusTile
                    tone={validatedCount === documents.length && hiddenCount === 0 ? 'success' : 'warning'}
                    label={t('Validés')}
                    value={validatedCount}
                    suffix={`/ ${documents.length + hiddenCount}`}
                    icon="validated"
                  />
                </Col>
              </Row>
              {documents.length === 0 ? (
                hiddenCount > 0 ? null : <EmptyState
                  icon="acquisition"
                  title={t('Aucun document produit')}
                  action={
                    <Button icon={<icons.add size={16} />} onClick={reset}>
                      {t('Nouveau lot')}
                    </Button>
                  }
                />
              ) : (
                <Table<BatchDoc>
                  rowKey="documentId"
                  dataSource={documents}
                  columns={columns}
                  size="middle"
                  scroll={{ x: 'max-content' }}
                  pagination={{
                    pageSize: 10,
                    showSizeChanger: true,
                    showTotal: (total) => tn(total, 'Un document', '{count} documents'),
                  }}
                />
              )}
            </>
          )}
        </Card>
      )}

      <IndexationModal
        open={modalOpen}
        startIndex={modalStart}
        batchId={batch?.batchId ?? null}
        documents={documents}
        onDocumentsChange={setDocuments}
        onClose={closeModal}
        typeLabel={typeLabel}
        planLabel={planLabel}
        confidentialiteLabel={confidentialiteLabel}
        dossierPath={dossierPath}
        qrIncidents={qrIncidents(status)}
        hiddenCount={hiddenCount}
      />
    </div>
  );
}
