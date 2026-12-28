'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, App, Button, Card, Collapse, Drawer, Grid } from 'antd';
import dynamic from 'next/dynamic';
import { useParams, useRouter } from 'next/navigation';
import {
  WfDefinitionStatus,
  WfDefinitionVersionStatus,
  type WfDefinitionDto,
  type WfDefinitionVersionDto,
  type WfGraph,
  type WfStep,
  type WfTaskTypeKey,
} from '@archivage/types';
import { useT } from '../../../../i18n/LocaleProvider';
import type { Formatters } from '../../../../i18n/format';
import { PageHeader } from '../../../../components/PageHeader';
import { EmptyState } from '../../../../components/EmptyState';
import { CardsSkeleton } from '../../../../components/skeletons';
import {
  WorkflowApiError,
  workflowErrorMessage,
  workflowsApi,
  type WfDefinitionVersionSummary,
  type WfEvalStatus,
  type WfToolCatalogEntry,
} from '../../../../lib/workflows-api';
import { canMarkLowRisk } from '../../../_lib/access';
import { toolGrantsHref } from '../../../_lib/guardrails-links';
import {
  applyGraph,
  canPublish,
  initEditor,
  isDirty,
  isReadOnly,
  loadLayout,
  markSaved,
  parseDefinitionId,
  describeSaveBlockers,
  normalizeChangeNote,
  parseRequestedVersion,
  pickVersionToOpen,
  publishBlockedReason,
  saveBlockers,
  saveLayout,
  select,
  setDescription,
  setLiveIssues,
  setName,
  setPositions,
  setServerIssues,
  setView,
  type EditorState,
  type EditorViewMode,
  type StorageLike,
} from '../../../_lib/editor-state';
import {
  addEdge,
  addStep,
  layoutGraph,
  moveEdge,
  removeEdge,
  removeStep,
  renameStepKey,
  setStart,
  updateEdge,
  updateStep,
  type Position,
  type PositionMap,
} from '../../../_lib/graph-model';
import { mergeIssues, summarizeIssues, validateLive } from '../../../_lib/graph-issues';
import { useWorkflowAccess } from '../../../_lib/useWorkflowAccess';
import { createRerunFlight } from '../../../_lib/single-flight';
import { AccessDenied } from '../../../instances/_components/AccessDenied';
import { AccessCheckFailed } from '../../../_components/AccessCheckFailed';
import { LinkButton } from '../../../../components/LinkButton';
import { LoadFailure } from '../../../../components/LoadFailure';
import { AuthoringBanner } from '../authoring/AuthoringBanner';
import { IssuesPanel } from '../canvas/IssuesPanel';
import { StepOutline } from '../canvas/StepOutline';
import { StepPalette } from '../canvas/StepPalette';
import type { EditorSelection } from '../canvas/types';
import {
  buildStepEvals,
  shouldFetchEvalStatus,
  shouldRefreshNow,
  type EditorGuardrails,
} from '../panels/editor-guardrails';
import { DefinitionStatusTag, VersionStatusTag } from './DefinitionStatusTags';
import { EditorToolbar, type ToolbarBusy } from './EditorToolbar';
import { PropertiesPane } from './PropertiesPane';
import { PublishModal } from './PublishModal';
import { useLeaveGuard } from './useLeaveGuard';
import { DESCRIPTION_MAX, NAME_MAX } from './WorkflowInfoPanel';
import '../../../workflows.css';
import '../panels/panels.css';
import '../authoring/authoring.css';
import './editeur.css';
// La vue liste et les problèmes s'affichent aussi sans le canevas (chargé à la demande) : leurs styles avec l'écran.
import '../canvas/canvas.css';

// Le canevas (React Flow) mesure le DOM : on ne le rend pas côté serveur.
const FlowCanvas = dynamic(() => import('../canvas/FlowCanvas').then((m) => m.FlowCanvas), {
  ssr: false,
  loading: () => <CanvasLoading />,
});

function CanvasLoading() {
  const { t } = useT();
  return (
    <div className="wfe-canvas-loading" role="status">
      {t('Chargement du canevas…')}
    </div>
  );
}

type LoadState =
  | { kind: 'loading' }
  | { kind: 'ready' }
  | { kind: 'invalid' }
  | { kind: 'forbidden' }
  | { kind: 'notfound'; message: string }
  | { kind: 'error'; message: string };

type SaveStatus = { kind: 'idle' | 'saving' | 'saved' | 'error'; text: string };

/** `localStorage` peut lever (navigation privée, stockage bloqué) : on le traite comme absent. */
function safeStorage(): StorageLike | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

function setUrlVersion(versionNumber: number): void {
  try {
    const url = new URL(window.location.href);
    url.searchParams.set('version', String(versionNumber));
    window.history.replaceState(window.history.state, '', url);
  } catch {
    /* sans importance : l'URL ne sert qu'à partager le lien */
  }
}

function hhmm(format: Formatters): string {
  return format.time(new Date(), { hour: '2-digit', minute: '2-digit' });
}

/** Éditeur d'un workflow : chargement, état, enregistrement, vérification, publication, versions, archivage. */
export function EditorView() {
  const params = useParams<{ definitionId?: string }>();
  const definitionId = parseDefinitionId(params?.definitionId);
  const router = useRouter();
  const { t, tn, format, dir, locale } = useT();
  const { message, modal } = App.useApp();
  const { access, error: accessError, retry: retryAccess } = useWorkflowAccess();
  const bp = Grid.useBreakpoint();
  const isDesktop = Boolean(bp.lg);
  const isMobile = !bp.md;

  const [load, setLoad] = useState<LoadState>({ kind: 'loading' });
  const [definition, setDefinition] = useState<WfDefinitionDto | null>(null);
  const [versions, setVersions] = useState<WfDefinitionVersionSummary[]>([]);
  const [version, setVersion] = useState<WfDefinitionVersionDto | null>(null);
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [liveFor, setLiveFor] = useState<WfGraph | null>(null);
  const [tools, setTools] = useState<WfToolCatalogEntry[] | null>(null);
  // Statut d'évaluation par étape : `null` = route indisponible (403/404) ou pas encore chargé.
  const [evalStatus, setEvalStatus] = useState<WfEvalStatus | null>(null);
  const [evalLoading, setEvalLoading] = useState(false);
  // Outils autorisés du workflow (administrateurs seulement) : `null` = non chargés ou échec silencieux.
  const [grantedKeys, setGrantedKeys] = useState<string[] | null>(null);

  const [busy, setBusy] = useState<ToolbarBusy>(null);
  const [versionsBusy, setVersionsBusy] = useState(false);
  const [lowRiskBusy, setLowRiskBusy] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>({ kind: 'idle', text: '' });
  const [publishOpen, setPublishOpen] = useState(false);
  const [publishNote, setPublishNote] = useState('');
  const [panelOpen, setPanelOpen] = useState(false);
  const [issuesKey, setIssuesKey] = useState<string[]>(['issues']);
  const [focusTick, setFocusTick] = useState(0);

  const propsRef = useRef<HTMLElement | null>(null);
  // Les chargements lisent la langue ici : en dépendre rechargerait l'écran (saisie perdue) à chaque changement.
  const tRef = useRef(t);
  tRef.current = t;
  // Copies « dernière valeur » pour les gestionnaires asynchrones (évite les fermetures périmées).
  const editorRef = useRef<EditorState | null>(null);
  const versionRef = useRef<WfDefinitionVersionDto | null>(null);
  const definitionRef = useRef<WfDefinitionDto | null>(null);
  const versionsRef = useRef<WfDefinitionVersionSummary[]>([]);
  const readOnlyRef = useRef(true);
  const auxLoaded = useRef(false);
  const loadSeq = useRef(0);
  const evalSeq = useRef(0);
  const grantsSeq = useRef(0);
  const lastGuardRefresh = useRef<number | null>(null);

  const canDesign = access?.canDesign ?? null;
  const canAdminister = access?.canAdminister ?? false;
  const canAdministerRef = useRef(false);
  canAdministerRef.current = canAdminister;

  /** Applique une transformation pure à l'état de l'éditeur ; la ref est à jour AVANT le rendu suivant. */
  const update = useCallback((fn: (s: EditorState) => EditorState) => {
    const current = editorRef.current;
    if (!current) return;
    const next = fn(current);
    if (next === current) return;
    editorRef.current = next;
    setEditor(next);
  }, []);

  /** Installe une version à l'écran : état propre, positions enregistrées, problèmes locaux calculés d'emblée. */
  const adopt = useCallback(
    (def: WfDefinitionDto, list: WfDefinitionVersionSummary[], ver: WfDefinitionVersionDto, view?: EditorViewMode) => {
      const initialView: EditorViewMode =
        view ?? (typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches ? 'list' : 'graph');
      const base = initEditor({
        graph: ver.graph,
        name: def.name,
        description: def.description,
        positions: loadLayout(safeStorage(), def.wfDefinitionId),
        view: initialView,
      });
      const next = setLiveIssues(base, validateLive(ver.graph, { isLowRisk: def.isLowRisk, t: tRef.current }).issues);
      definitionRef.current = def;
      versionRef.current = ver;
      versionsRef.current = list;
      editorRef.current = next;
      setDefinition(def);
      setVersions(list);
      setVersion(ver);
      setEditor(next);
      setLiveFor(next.graph);
      setSaveStatus({ kind: 'idle', text: '' });
    },
    [],
  );

  const loadAll = useCallback(
    async (requested?: number) => {
      if (definitionId === null) return;
      const seq = ++loadSeq.current;
      setLoad({ kind: 'loading' });
      try {
        const detail = await workflowsApi.getDefinition(definitionId);
        const number = pickVersionToOpen(detail.versions, requested);
        if (number === null) {
          throw new WorkflowApiError(404, tRef.current('Ce workflow ne contient aucune version.'));
        }
        const [ver, toolList] = await Promise.all([
          workflowsApi.getVersion(definitionId, number),
          // Chargé une seule fois ; `null` (API absente ou refusée) est un état normal, jamais une erreur.
          // Le statut d'évaluation et les autorisations d'outils ont leur propre rafraîchissement (voir plus bas).
          auxLoaded.current ? Promise.resolve(undefined) : workflowsApi.listAgentTools().catch(() => null),
        ]);
        if (seq !== loadSeq.current) return;
        if (!auxLoaded.current) {
          auxLoaded.current = true;
          setTools(toolList ?? null);
        }
        adopt(detail.definition, detail.versions, ver);
        setUrlVersion(number);
        setLoad({ kind: 'ready' });
      } catch (e) {
        if (seq !== loadSeq.current) return;
        if (e instanceof WorkflowApiError && e.forbidden) setLoad({ kind: 'forbidden' });
        else if (e instanceof WorkflowApiError && e.notFound) setLoad({ kind: 'notfound', message: workflowErrorMessage(e, tRef.current) });
        else setLoad({ kind: 'error', message: workflowErrorMessage(e, tRef.current) });
      }
    },
    [adopt, definitionId],
  );

  // Chargement initial : `?version=n` est lu dans l'URL au moment du chargement uniquement.
  useEffect(() => {
    if (definitionId === null) {
      setLoad({ kind: 'invalid' });
      return;
    }
    if (!canDesign) return;
    let requested: number | undefined;
    try {
      requested = parseRequestedVersion(new URLSearchParams(window.location.search).get('version'));
    } catch {
      requested = undefined;
    }
    void loadAll(requested);
  }, [definitionId, canDesign, loadAll]);

  const refreshDetail = useCallback(async () => {
    if (definitionId === null) return;
    try {
      const detail = await workflowsApi.getDefinition(definitionId);
      definitionRef.current = detail.definition;
      versionsRef.current = detail.versions;
      setDefinition(detail.definition);
      setVersions(detail.versions);
    } catch (e) {
      message.warning(t('La liste des versions n’a pas pu être actualisée. {error}', { error: workflowErrorMessage(e, t) }));
    }
  }, [definitionId, message, t]);

  // ----- Dérivés -----
  const readOnly = version && definition ? isReadOnly(version.status, definition.status) : true;
  readOnlyRef.current = readOnly;
  const dirty = editor ? isDirty(editor) : false;
  const isLowRisk = definition?.isLowRisk ?? false;

  // ----- Statut d'évaluation et outils autorisés (jamais bloquants : une erreur réseau garde l'éditeur utilisable) -----
  const refreshEval = useCallback(async () => {
    if (!shouldFetchEvalStatus(readOnlyRef.current, definitionId) || definitionId === null) return;
    const seq = ++evalSeq.current;
    setEvalLoading(true);
    try {
      // `null` (403/404) : l'état devient « indisponible » et « Autonome » reste grisé.
      const status = await workflowsApi.getEvalStatus(definitionId);
      if (seq === evalSeq.current) setEvalStatus(status);
    } catch {
      /* erreur réseau ou serveur : on garde le dernier état connu */
    } finally {
      if (seq === evalSeq.current) setEvalLoading(false);
    }
  }, [definitionId]);

  const refreshGrants = useCallback(async () => {
    if (definitionId === null || readOnlyRef.current || !canAdministerRef.current) return;
    const seq = ++grantsSeq.current;
    try {
      const grants = await workflowsApi.getToolGrants(definitionId);
      if (seq === grantsSeq.current && Array.isArray(grants)) setGrantedKeys(grants.map((g) => g.toolKey));
    } catch {
      /* échec silencieux : pas d'avertissement d'outils non autorisés */
    }
  }, [definitionId]);

  const ready = load.kind === 'ready';
  // Au chargement (et au passage sur un brouillon) : l'évaluation se fait sur une autre page, d'où les rafraîchissements.
  useEffect(() => {
    if (!ready || readOnly) return;
    void refreshEval();
    void refreshGrants();
  }, [ready, readOnly, canAdminister, refreshEval, refreshGrants]);

  // Retour sur l'onglet ou la fenêtre : l'état a pu changer sur la page d'évaluation ou des outils autorisés.
  useEffect(() => {
    if (!ready) return;
    const onBack = () => {
      if (document.visibilityState === 'hidden') return;
      const now = Date.now();
      if (!shouldRefreshNow(lastGuardRefresh.current, now)) return;
      lastGuardRefresh.current = now;
      void refreshEval();
      void refreshGrants();
    };
    document.addEventListener('visibilitychange', onBack);
    window.addEventListener('focus', onBack);
    return () => {
      document.removeEventListener('visibilitychange', onBack);
      window.removeEventListener('focus', onBack);
    };
  }, [ready, refreshEval, refreshGrants]);

  // Vérification en direct (debounce 250 ms) : l'état « problèmes locaux » suit le graphe affiché.
  const graph = editor?.graph;
  useEffect(() => {
    if (!graph) return;
    const timer = window.setTimeout(() => {
      const result = validateLive(graph, { isLowRisk, t });
      update((s) => (s.graph === graph ? setLiveIssues(s, result.issues) : s));
      setLiveFor(graph);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [graph, isLowRisk, update, t]);

  // Positions : conservées localement (le serveur ne stocke aucune position).
  const positions = editor?.positions;
  useEffect(() => {
    if (!positions || definitionId === null) return;
    const timer = window.setTimeout(() => saveLayout(safeStorage(), definitionId, positions), 400);
    return () => window.clearTimeout(timer);
  }, [positions, definitionId]);

  const allIssues = useMemo(
    () => (editor ? mergeIssues(editor.liveIssues, editor.serverIssues) : []),
    [editor],
  );

  // ----- Confirmations -----
  const confirmDiscard = useCallback(
    () =>
      new Promise<boolean>((resolve) => {
        modal.confirm({
          title: t('Quitter sans enregistrer ?'),
          content: t('Vos modifications non enregistrées seront perdues.'),
          okText: t('Quitter sans enregistrer'),
          cancelText: t('Rester'),
          okButtonProps: { danger: true },
          onOk: () => resolve(true),
          onCancel: () => resolve(false),
        });
      }),
    [modal, t],
  );
  useLeaveGuard(dirty, confirmDiscard, (href) => router.push(href));

  const confirmAsk = useCallback(
    (title: string, content: string, okText: string, danger = false) =>
      new Promise<boolean>((resolve) => {
        modal.confirm({
          title,
          content,
          okText,
          cancelText: t('Annuler'),
          okButtonProps: { danger },
          onOk: () => resolve(true),
          onCancel: () => resolve(false),
        });
      }),
    [modal, t],
  );

  // ----- Modifications du graphe (toujours par les opérations pures de graph-model) -----
  const mutate = useCallback(
    (
      op: (g: WfGraph) => { graph: WfGraph; error?: string },
      opts: { toast?: boolean; apply?: Parameters<typeof applyGraph>[2] } = {},
    ): string | undefined => {
      const current = editorRef.current;
      if (!current || readOnlyRef.current) return undefined;
      const result = op(current.graph);
      if (result.error) {
        if (opts.toast !== false) message.warning(result.error);
        return result.error;
      }
      update((s) => applyGraph(s, result.graph, opts.apply));
      return undefined;
    },
    [message, update],
  );

  const handleSelect = useCallback(
    (selection: EditorSelection) => {
      update((s) => select(s, selection));
      if (selection && !isDesktop) setPanelOpen(true);
    },
    [isDesktop, update],
  );

  const handleAddStep = useCallback(
    (type: WfTaskTypeKey, afterKey?: string) => {
      const current = editorRef.current;
      if (!current || readOnlyRef.current) return;
      const result = addStep(current.graph, type, afterKey !== undefined ? { afterKey, t } : { t });
      update((s) => select(applyGraph(s, result.graph), { kind: 'step', key: result.key }));
      if (!isDesktop) setPanelOpen(true);
    },
    [isDesktop, update, t],
  );

  const handleDropStep = useCallback(
    (type: WfTaskTypeKey, position: Position) => {
      const current = editorRef.current;
      if (!current || readOnlyRef.current) return;
      const result = addStep(current.graph, type, { t });
      update((s) =>
        select(
          applyGraph(s, result.graph, { positions: { ...s.positions, [result.key]: position } }),
          { kind: 'step', key: result.key },
        ),
      );
    },
    [update, t],
  );

  const handleDeleteSteps = useCallback(
    (keys: string[]) => {
      const current = editorRef.current;
      if (!current || readOnlyRef.current) return;
      let next = current.graph;
      for (const key of keys) next = removeStep(next, key);
      if (next === current.graph) {
        message.warning(t('La dernière étape ne peut pas être supprimée : un workflow en a toujours au moins une.'));
        return;
      }
      if (keys.includes(current.graph.start) && next.start !== current.graph.start) {
        const first = next.steps.find((s) => s.key === next.start);
        message.info(
          t('L’étape de départ a été supprimée : « {name} » devient l’étape de départ.', { name: first?.name ?? next.start }),
        );
      }
      update((s) => applyGraph(s, next));
    },
    [message, update, t],
  );

  const handleDeleteEdges = useCallback(
    (edges: Array<{ from: string; to: string }>) => {
      const current = editorRef.current;
      if (!current || readOnlyRef.current) return;
      let next = current.graph;
      for (const e of edges) next = removeEdge(next, e.from, e.to);
      update((s) => applyGraph(s, next));
    },
    [update],
  );

  const handleStepChange = useCallback(
    (key: string, patch: Partial<Omit<WfStep, 'key' | 'next'>>) => {
      mutate((g) => ({ graph: updateStep(g, key, patch) }));
    },
    [mutate],
  );

  const handleRenameKey = useCallback(
    (oldKey: string, newKey: string): string | undefined =>
      // Le message d'erreur est affiché par le panneau, sous le champ : pas de notification en plus.
      mutate((g) => renameStepKey(g, oldKey, newKey, t), {
        toast: false,
        apply: { renamedKey: { from: oldKey, to: newKey } },
      }),
    [mutate, t],
  );

  const handleAutoLayout = useCallback(() => {
    update((s) => setPositions(s, layoutGraph(s.graph)));
    message.success(t('Étapes réorganisées automatiquement.'));
  }, [message, update, t]);

  // ----- Enregistrement -----
  const performSave = useCallback(async (): Promise<boolean> => {
    const s = editorRef.current;
    const def = definitionRef.current;
    const ver = versionRef.current;
    if (!s || !def || !ver || readOnlyRef.current) return false;
    const name = s.name.trim();
    if (name.length < 1 || name.length > NAME_MAX) {
      message.warning(t('Le nom du workflow est obligatoire (1 à {max} caractères).', { max: NAME_MAX }));
      return false;
    }
    if (s.description.length > DESCRIPTION_MAX) {
      message.warning(t('La description ne peut pas dépasser {max} caractères.', { max: DESCRIPTION_MAX }));
      return false;
    }
    // Forme invalide (objectif d'agent vide, nom d'étape vide…) : l'API refuserait tout en 400, on explique avant.
    const blockers = saveBlockers(s.graph, def.isLowRisk, t);
    if (blockers.length > 0) {
      const text = describeSaveBlockers(blockers, t);
      setSaveStatus({ kind: 'error', text });
      message.warning(text);
      const first = blockers.find((b) => b.stepKey);
      if (first?.stepKey) update((cur) => select(cur, { kind: 'step', key: first.stepKey as string }));
      return false;
    }
    setBusy('save');
    setSaveStatus({ kind: 'saving', text: t('Enregistrement en cours…') });
    // Instantané ENVOYÉ : ce qui change pendant l'appel reste « non enregistré ».
    const snapshot = { graph: s.graph, name: s.name, description: s.description };
    try {
      const res = await workflowsApi.updateDraft(def.wfDefinitionId, {
        graph: s.graph,
        name,
        description: s.description.trim() === '' ? null : s.description,
      });
      definitionRef.current = res.definition;
      setDefinition(res.definition);
      if (res.version.versionNumber !== ver.versionNumber) {
        // Dernière version publiée : l'API a ouvert un NOUVEAU brouillon (numéro suivant).
        versionRef.current = res.version;
        setVersion(res.version);
        setUrlVersion(res.version.versionNumber);
        message.info(t('Un nouveau brouillon (version n° {n}) a été créé et ouvert.', { n: res.version.versionNumber }));
        void refreshDetail();
      } else {
        versionRef.current = res.version;
        setVersion(res.version);
      }
      update((cur) => markSaved(cur, snapshot));
      setSaveStatus({ kind: 'saved', text: t('Brouillon enregistré à {time}.', { time: hhmm(format) }) });
      // L'évaluation porte sur la version enregistrée : l'éligibilité des étapes a pu changer.
      void refreshEval();
      void refreshGrants();
      return true;
    } catch (e) {
      const text = workflowErrorMessage(e, t);
      setSaveStatus({ kind: 'error', text: t('Échec de l’enregistrement : vos modifications sont conservées à l’écran.') });
      message.error(text);
      if (e instanceof WorkflowApiError && e.conflict) void refreshDetail();
      return false;
    } finally {
      setBusy(null);
    }
  }, [format, message, refreshDetail, refreshEval, refreshGrants, t, update]);

  // Un seul PUT à la fois : Ctrl+S pendant l'appel rejoue l'enregistrement à sa fin si la saisie a changé.
  const saveFlight = useRef(createRerunFlight());
  const save = useCallback(
    () => saveFlight.current(performSave, () => (editorRef.current ? isDirty(editorRef.current) : false)),
    [performSave],
  );

  const verify = useCallback(async () => {
    const s = editorRef.current;
    const def = definitionRef.current;
    if (!s || !def || readOnlyRef.current) return;
    if (isDirty(s)) {
      // Le serveur vérifie le brouillon ENREGISTRÉ : on l'enregistre d'abord, avec l'accord de l'utilisateur.
      const ok = await confirmAsk(
        t('Enregistrer avant de vérifier ?'),
        t('La vérification porte sur le brouillon enregistré. Vos modifications vont d’abord être enregistrées.'),
        t('Enregistrer et vérifier'),
      );
      if (!ok || !(await save())) return;
    }
    setBusy('verify');
    try {
      const res = await workflowsApi.validateDraft(def.wfDefinitionId);
      update((cur) => setServerIssues(cur, res.issues, true));
      if (res.issues.length === 0) message.success(t('Vérification réussie : aucun problème, le workflow peut être publié.'));
      else {
        message.warning(
          t('Vérification terminée : {summary}.', { summary: summarizeIssues(res.issues, t, tn).toLocaleLowerCase(locale) }),
        );
      }
    } catch (e) {
      message.error(workflowErrorMessage(e, t));
    } finally {
      setBusy(null);
    }
  }, [confirmAsk, locale, message, save, t, update]);

  const publish = useCallback(async () => {
    const def = definitionRef.current;
    const ver = versionRef.current;
    if (!def || !ver) return;
    setBusy('publish');
    try {
      const note = normalizeChangeNote(publishNote);
      // La note part AVANT la publication : une fois publiée, la version est immuable.
      if (note) await workflowsApi.updateDraft(def.wfDefinitionId, { changeNote: note });
      const res = await workflowsApi.publish(def.wfDefinitionId);
      definitionRef.current = res.definition;
      versionRef.current = res.version;
      setDefinition(res.definition);
      setVersion(res.version);
      setUrlVersion(res.version.versionNumber);
      setPublishOpen(false);
      setPublishNote('');
      update((cur) => setServerIssues(cur, [], false));
      message.success(t('Version n° {n} publiée. Elle est désormais immuable.', { n: res.version.versionNumber }));
      void refreshDetail();
    } catch (e) {
      setPublishOpen(false);
      if (e instanceof WorkflowApiError && e.status === 422 && e.issues) {
        update((cur) => setServerIssues(cur, e.issues ?? [], true));
        // Les causes sont expliquées en français (avec liens d'action) dans le panneau : on le déplie.
        setIssuesKey(['issues']);
        message.error(t('Publication refusée : le workflow comporte des problèmes. Ils sont listés sous l’éditeur.'));
      } else {
        message.error(workflowErrorMessage(e, t));
        if (e instanceof WorkflowApiError && e.conflict) void refreshDetail();
      }
    } finally {
      setBusy(null);
    }
  }, [message, publishNote, refreshDetail, t, update]);

  const archiveWorkflow = useCallback(async () => {
    const def = definitionRef.current;
    const s = editorRef.current;
    if (!def) return;
    const ok = await confirmAsk(
      t('Archiver « {name} » ?', { name: def.name }),
      s && isDirty(s)
        ? t(
            'Le workflow n’est plus proposé au lancement et devient non modifiable. Les instances en cours ne sont pas touchées. Les modifications non enregistrées seront perdues.',
          )
        : t(
            'Le workflow n’est plus proposé au lancement et devient non modifiable. Les instances en cours ne sont pas touchées.',
          ),
      t('Archiver'),
      true,
    );
    if (!ok) return;
    setBusy('archive');
    try {
      const updated = await workflowsApi.archive(def.wfDefinitionId);
      definitionRef.current = updated;
      setDefinition(updated);
      message.success(t('Workflow archivé : il est maintenant en lecture seule.'));
      void refreshDetail();
    } catch (e) {
      message.error(workflowErrorMessage(e, t));
      if (e instanceof WorkflowApiError && e.conflict) void refreshDetail();
    } finally {
      setBusy(null);
    }
  }, [confirmAsk, message, refreshDetail, t]);

  /**
   * Nouveau brouillon à partir d'une version figée : `updateDraft` avec le graphe de cette version.
   * S'il existe déjà un brouillon, l'API le met à jour : il est donc ÉCRASÉ, d'où la confirmation.
   */
  const createDraftFrom = useCallback(
    async (versionNumber: number) => {
      const def = definitionRef.current;
      const s = editorRef.current;
      if (!def || def.status === WfDefinitionStatus.Archived) return;
      const existing = versionsRef.current.find((v) => v.status === WfDefinitionVersionStatus.Draft);
      if (existing) {
        const vars = { current: existing.versionNumber, source: versionNumber };
        const ok = await confirmAsk(
          t('Remplacer le brouillon existant ?'),
          versionRef.current?.versionNumber === existing.versionNumber && s && isDirty(s)
            ? t(
                'Le brouillon actuel (version n° {current}) sera écrasé par le contenu de la version n° {source}. Ses modifications non enregistrées seront aussi perdues. Cette action est irréversible.',
                vars,
              )
            : t(
                'Le brouillon actuel (version n° {current}) sera écrasé par le contenu de la version n° {source}. Cette action est irréversible.',
                vars,
              ),
          t('Écraser le brouillon'),
          true,
        );
        if (!ok) return;
      } else if (s && isDirty(s)) {
        // Cas limite : brouillon ouvert avec des modifications mais absent de la liste (liste périmée).
        if (!(await confirmDiscard())) return;
      }
      setBusy('draft');
      setVersionsBusy(true);
      try {
        const current = versionRef.current;
        const source =
          current && current.versionNumber === versionNumber
            ? current
            : await workflowsApi.getVersion(def.wfDefinitionId, versionNumber);
        const res = await workflowsApi.updateDraft(def.wfDefinitionId, {
          graph: source.graph,
          // Note enregistrée côté serveur : volontairement non traduite (donnée partagée entre utilisateurs).
          changeNote: `Copie de la version ${versionNumber}`,
        });
        const detail = await workflowsApi.getDefinition(def.wfDefinitionId);
        adopt(detail.definition, detail.versions, res.version, editorRef.current?.view);
        setUrlVersion(res.version.versionNumber);
        message.success(
          t('Brouillon (version n° {n}) créé à partir de la version n° {source}.', {
            n: res.version.versionNumber,
            source: versionNumber,
          }),
        );
      } catch (e) {
        message.error(workflowErrorMessage(e, t));
        if (e instanceof WorkflowApiError && e.conflict) void refreshDetail();
      } finally {
        setBusy(null);
        setVersionsBusy(false);
      }
    },
    [adopt, confirmAsk, confirmDiscard, message, refreshDetail, t],
  );

  const openVersion = useCallback(
    async (versionNumber: number) => {
      const def = definitionRef.current;
      const s = editorRef.current;
      if (!def) return;
      if (s && isDirty(s) && !readOnlyRef.current && !(await confirmDiscard())) return;
      setVersionsBusy(true);
      try {
        const ver = await workflowsApi.getVersion(def.wfDefinitionId, versionNumber);
        adopt(def, versionsRef.current, ver, editorRef.current?.view);
        setUrlVersion(versionNumber);
      } catch (e) {
        message.error(workflowErrorMessage(e, t));
      } finally {
        setVersionsBusy(false);
      }
    },
    [adopt, confirmDiscard, message],
  );

  const changeLowRisk = useCallback(
    async (next: boolean) => {
      const def = definitionRef.current;
      if (!def) return;
      setLowRiskBusy(true);
      try {
        const updated = await workflowsApi.setLowRisk(def.wfDefinitionId, next);
        definitionRef.current = updated;
        setDefinition(updated);
        message.success(next ? t('Workflow marqué à faible risque.') : t('Le marquage « faible risque » a été retiré.'));
      } catch (e) {
        // 409 : une étape agent autonome existe encore ; 403 : réservé aux administrateurs.
        message.error(workflowErrorMessage(e, t));
      } finally {
        setLowRiskBusy(false);
      }
    },
    [message, t],
  );

  // Ctrl/Cmd + S : enregistrer (confort ; le bouton reste la voie principale).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        const s = editorRef.current;
        if (s && isDirty(s) && !readOnlyRef.current) void save();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [save]);

  // « Voir le problème » : sélectionne l'étape puis amène le focus sur son panneau.
  const handleFocusStep = useCallback(
    (key: string) => {
      handleSelect({ kind: 'step', key });
      setFocusTick((t) => t + 1);
    },
    [handleSelect],
  );
  useEffect(() => {
    if (focusTick === 0 || !isDesktop) return;
    const el = propsRef.current;
    if (!el) return;
    el.focus();
    el.scrollIntoView({ block: 'nearest' });
  }, [focusTick, isDesktop]);

  // ----- Rendu -----
  // Une panne de lecture du profil n’est pas un refus : elle passe avant tout « Accès refusé ».
  if (accessError != null) {
    return (
      <div>
        <PageHeader title={t('Conception du workflow')} />
        <AccessCheckFailed onRetry={retryAccess} />
      </div>
    );
  }
  if (access === null) {
    return (
      <div>
        <PageHeader title={t('Conception du workflow')} />
        <CardsSkeleton count={2} />
      </div>
    );
  }
  if (!canDesign || load.kind === 'forbidden') {
    return (
      <div>
        <PageHeader title={t('Conception du workflow')} />
        <AccessDenied
          message={t('Accès refusé. Votre rôle ne permet pas de concevoir des workflows. Demandez l’accès à un administrateur.')}
        />
      </div>
    );
  }
  if (load.kind === 'invalid' || load.kind === 'notfound') {
    return (
      <div>
        <PageHeader title={t('Conception du workflow')} />
        <div role="alert">
          <EmptyState
            icon="alert"
            title={
              load.kind === 'invalid'
                ? t('Ce lien ne correspond à aucun workflow.')
                : t('Ce workflow est introuvable ou n’est plus accessible.')
            }
            action={
              <LinkButton type="primary" href="/workflows/conception">
                {t('Retour à la liste des workflows')}
              </LinkButton>
            }
          />
        </div>
      </div>
    );
  }
  if (load.kind === 'error') {
    return (
      <div>
        <PageHeader title={t('Conception du workflow')} />
        <Card>
          <LoadFailure title={load.message} onRetry={loadAll} />
        </Card>
      </div>
    );
  }
  if (load.kind === 'loading' || !editor || !definition || !version) {
    return (
      <div aria-busy="true">
        <PageHeader title={t('Conception du workflow')} />
        <CardsSkeleton count={2} />
      </div>
    );
  }

  const ctx = { versionStatus: version.status, definitionStatus: definition.status };
  const isDraftVersion = version.status === WfDefinitionVersionStatus.Draft;
  const definitionArchived = definition.status === WfDefinitionStatus.Archived;
  const livePending = liveFor !== editor.graph;
  const publishAllowed = canPublish(editor, ctx) && !livePending;
  const blockedReason = publishAllowed
    ? null
    : (publishBlockedReason(editor, ctx, t) ?? (livePending ? t('Vérification en cours…') : null));
  const hasAutonomousStep = editor.graph.steps.some((s) => s.agent?.autonomy === 'autonome');
  const displayName = editor.name.trim() === '' ? t('Workflow sans nom') : editor.name;

  const banner = (() => {
    if (definitionArchived) {
      return {
        text: t('Ce workflow est archivé : il est en lecture seule.'),
        draft: false,
      };
    }
    if (version.status === WfDefinitionVersionStatus.Published) {
      return {
        text: t('Version n° {n} publiée — immuable. Pour la modifier, créez un brouillon.', { n: version.versionNumber }),
        draft: true,
      };
    }
    if (version.status === WfDefinitionVersionStatus.Archived) {
      return {
        text: t('Version n° {n} archivée — immuable. Pour la reprendre, créez un brouillon à partir de cette version.', {
          n: version.versionNumber,
        }),
        draft: true,
      };
    }
    return null;
  })();

  // Évaluation et outils autorisés : l'éligibilité est PAR ÉTAPE (`null` côté étape si la route est indisponible).
  const guardrails: EditorGuardrails = {
    definitionId: definition.wfDefinitionId,
    stepEvals: buildStepEvals(evalStatus),
    evalLoading,
    dirty,
    canAdminister,
    grantedKeys,
    onRefreshEval: () => void refreshEval(),
  };
  const toolGrantsLink = canAdminister ? toolGrantsHref(definition.wfDefinitionId) : null;

  const propsNode = (
    <PropertiesPane
      graph={editor.graph}
      selection={editor.selection}
      readOnly={readOnly}
      isLowRisk={isLowRisk}
      hasPassedEval={null}
      guardrails={guardrails}
      tools={tools}
      issues={allIssues}
      info={{
        definitionId: definition.wfDefinitionId,
        name: editor.name,
        description: editor.description,
        readOnly,
        isLowRisk,
        canMarkLowRisk: access ? canMarkLowRisk(access) : false,
        lowRiskBusy,
        hasAutonomousStep,
        versions,
        openedVersion: version.versionNumber,
        definitionArchived,
        versionsBusy: versionsBusy || busy !== null,
        onName: (v) => update((s) => setName(s, v)),
        onDescription: (v) => update((s) => setDescription(s, v)),
        onLowRisk: (next) => void changeLowRisk(next),
        onOpenVersion: (n) => void openVersion(n),
        onCreateDraftFrom: (n) => void createDraftFrom(n),
      }}
      onStepChange={handleStepChange}
      onRenameKey={handleRenameKey}
      onSetStart={(key) => mutate((g) => ({ graph: setStart(g, key) }))}
      onRemoveStep={(key) => handleDeleteSteps([key])}
      onEdgeChange={(from, to, patch) => mutate((g) => updateEdge(g, from, to, patch, t))}
      onMoveEdge={(from, to, delta) => mutate((g) => ({ graph: moveEdge(g, from, to, delta) }))}
      onRemoveEdge={(from, to) => handleDeleteEdges([{ from, to }])}
      onShowInfo={() => handleSelect(null)}
    />
  );

  const drawerTitle =
    editor.selection?.kind === 'step'
      ? t('Propriétés de l’étape')
      : editor.selection?.kind === 'edge'
        ? t('Propriétés de la transition')
        : t('Fiche du workflow');

  const showGraph = editor.view === 'graph';

  const center = showGraph ? (
    <div className="wfe-canvas-box">
      <FlowCanvas
        graph={editor.graph}
        positions={editor.positions}
        issues={allIssues}
        readOnly={readOnly}
        selection={editor.selection}
        onSelect={handleSelect}
        onPositionsChange={(next: PositionMap) => update((s) => setPositions(s, next))}
        onConnect={(from, to) => void mutate((g) => addEdge(g, from, to, {}, t))}
        onDeleteSteps={handleDeleteSteps}
        onDeleteEdges={handleDeleteEdges}
        onDropStep={handleDropStep}
      />
    </div>
  ) : (
    <StepOutline
      graph={editor.graph}
      issues={allIssues}
      selection={editor.selection}
      readOnly={readOnly}
      onSelect={handleSelect}
      onAddStep={handleAddStep}
      onAddEdge={(from, to) => mutate((g) => addEdge(g, from, to, {}, t), { toast: false })}
      onRemoveStep={(key) => handleDeleteSteps([key])}
      onRemoveEdge={(from, to) => handleDeleteEdges([{ from, to }])}
    />
  );

  const palette = <StepPalette disabled={readOnly} onAdd={(type) => handleAddStep(type)} />;

  return (
    <div className="wfe-root">
      <PageHeader
        title={displayName}
        breadcrumb={[{ label: t('Conception des workflows'), href: '/workflows/conception' }, { label: displayName }]}
      />

      <div className="wfe-status-row">
        <DefinitionStatusTag status={definition.status} />
        <span>{t('Version n° {n}', { n: version.versionNumber })}</span>
        <VersionStatusTag status={version.status} />
        {dirty && <strong className="wfe-dirty">{t('Modifications non enregistrées')}</strong>}
        <span className="wfe-save-status" role="status" aria-live="polite">
          {saveStatus.kind === 'saved' && dirty ? '' : saveStatus.text}
        </span>
      </div>

      {banner && (
        <Alert
          className="wfe-banner"
          type={definitionArchived ? 'warning' : 'info'}
          showIcon
          message={banner.text}
          action={
            banner.draft && !definitionArchived ? (
              <Button size="small" disabled={busy !== null} onClick={() => void createDraftFrom(version.versionNumber)}>
                {t('Créer un brouillon')}
              </Button>
            ) : undefined
          }
        />
      )}

      <AuthoringBanner
        definitionId={definition.wfDefinitionId}
        graph={editor.graph}
        onSelectStep={(key) => handleSelect({ kind: 'step', key })}
      />

      <EditorToolbar
        compact={isMobile}
        readOnly={readOnly}
        isDraftVersion={isDraftVersion}
        definitionArchived={definitionArchived}
        dirty={dirty}
        busy={busy}
        canPublish={publishAllowed}
        publishBlockedReason={blockedReason}
        toolGrantsLink={toolGrantsLink}
        view={editor.view}
        onView={(v) => update((s) => setView(s, v))}
        onSave={() => void save()}
        onVerify={() => void verify()}
        onPublish={() => setPublishOpen(true)}
        onCreateDraft={() => void createDraftFrom(version.versionNumber)}
        onArchive={() => void archiveWorkflow()}
        onAutoLayout={handleAutoLayout}
      />

      {isMobile && showGraph && (
        <p className="wfe-hint">
          {t('La vue graphique est peu pratique sur un petit écran : la vue liste permet de tout modifier plus facilement.')}
        </p>
      )}

      {isDesktop ? (
        <div className={`wfe-main${showGraph ? '' : ' wfe-main--list'}`}>
          {showGraph && <aside className="wfe-palette" aria-label={t('Types d’étape')}>{palette}</aside>}
          <section className="wfe-center" aria-label={showGraph ? t('Graphique du workflow') : t('Liste des étapes')}>
            {center}
          </section>
          <aside
            className="wfe-props"
            aria-label={t('Propriétés')}
            tabIndex={-1}
            ref={(el) => {
              propsRef.current = el;
            }}
          >
            {propsNode}
          </aside>
        </div>
      ) : (
        <div className="wfe-main wfe-main--stacked">
          {showGraph && (
            <Collapse
              size="small"
              items={[{ key: 'palette', label: t('Ajouter une étape'), children: palette }]}
            />
          )}
          <div className="wfe-subbar">
            <Button onClick={() => setPanelOpen(true)}>{t('Propriétés')}</Button>
          </div>
          <section className="wfe-center" aria-label={showGraph ? t('Graphique du workflow') : t('Liste des étapes')}>
            {center}
          </section>
        </div>
      )}

      <Collapse
        className="wfe-issues"
        activeKey={issuesKey}
        onChange={(k) => setIssuesKey(Array.isArray(k) ? k : [k])}
        items={[
          {
            key: 'issues',
            label: t('Problèmes du workflow ({n})', { n: allIssues.length }),
            children: (
              <IssuesPanel
                definitionId={definition.wfDefinitionId}
                canAdminister={canAdminister}
                graph={editor.graph}
                issues={allIssues}
                serverChecked={editor.serverChecked}
                onFocusStep={handleFocusStep}
              />
            ),
          },
        ]}
      />

      {!isDesktop && (
        <Drawer
          open={panelOpen}
          onClose={() => setPanelOpen(false)}
          title={drawerTitle}
          placement={isMobile ? 'bottom' : dir === 'rtl' ? 'left' : 'right'}
          height={isMobile ? '88%' : undefined}
          width={isMobile ? '100%' : 440}
          destroyOnHidden
        >
          {propsNode}
        </Drawer>
      )}

      <PublishModal
        open={publishOpen}
        versionNumber={version.versionNumber}
        note={publishNote}
        busy={busy === 'publish'}
        onNote={setPublishNote}
        onConfirm={() => void publish()}
        onCancel={() => setPublishOpen(false)}
      />
    </div>
  );
}
