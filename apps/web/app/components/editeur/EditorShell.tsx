'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Alert, Badge, Button, Card, Drawer, Dropdown, Form, Grid, Input, Modal, Skeleton } from 'antd';
import type { MenuProps } from 'antd';
import * as Y from 'yjs';
import { HocuspocusProvider, WebSocketStatus } from '@hocuspocus/provider';
import { EditorContent, useEditor, type Editor } from '@tiptap/react';
import Collaboration from '@tiptap/extension-collaboration';
import CollaborationCaret from '@tiptap/extension-collaboration-caret';
import { Check, FileDown, FileUp, History, MessageSquare, MoreHorizontal, Save, Sparkles, X } from 'lucide-react';
import { COMMENTS_KEY, EDITOR_FRAGMENT, createEditorExtensions, listComments } from '@archivage/editor';
import { useT } from '../../i18n/LocaleProvider';
import { PageHeader } from '../PageHeader';
import { EmptyState } from '../EmptyState';
import { useFeedback, useNotify } from '../feedback';
import { LoadFailure } from '../LoadFailure';
import { StateMark } from '../StateMark';
import { iconDefaults } from '../../theme/icons';
import { space } from '../../theme/tokens';
import { ApiError, errorMessage } from '../../lib/api';
import { goBackOr } from '../../lib/back-navigation';
import { readSessionToken } from '../../lib/session';
import { RIGHTS_RECHECK_MS, awaitsAcknowledgement, saveKind, shouldStampSaved } from '../../lib/editeur-ui';
import {
  LIMIT_MAX_ATTEMPTS,
  STABLE_CONNECTION_MS,
  closeAction,
  currentVersionNumber,
  deriveWsUrl,
  docRecreation,
  editeurApi,
  initials,
  interpretCloseCode,
  redirectToLogin,
  presenceColor,
  type GedCollabSession,
  versionNumberAfterSave,
} from '../../lib/editeur';
import { docVersionsApi } from '../../lib/doc-versions';
import { EditorToolbar } from './EditorToolbar';
import { CommentsPanel, makeDraft, type CommentDraft } from './CommentsPanel';
import { VersionHistoryPanel } from './VersionHistoryPanel';
import { DraftingPanel } from './DraftingPanel';
import { createMentionSuggestion } from './mention-suggestion';
import styles from './editeur.module.css';

const ICON = { size: 16, strokeWidth: iconDefaults.strokeWidth } as const;

type Panel = 'comments' | 'history' | 'drafting' | null;
type ConnState = 'connecting' | 'connected' | 'disconnected';
type CloseBanner =
  | { type: 'structure' }
  | { type: 'retry'; attempt: number; seconds: number }
  | { type: 'giveup' };

interface PresenceUser {
  clientId: number;
  userGroupId: number | null;
  name: string;
  color: string;
}

/** Attend (au plus `timeoutMs`) que le serveur ait reçu toutes nos modifications. */
async function waitSynced(provider: HocuspocusProvider, timeoutMs = 4000): Promise<void> {
  const start = Date.now();
  while (provider.unsyncedChanges > 0 && Date.now() - start < timeoutMs) {
    await new Promise((r) => setTimeout(r, 100));
  }
}

function EditorSkeleton() {
  const { t } = useT();
  return (
    <div aria-busy="true" aria-label={t('Chargement de l’éditeur')}>
      <Skeleton.Input active size="large" style={{ width: 'min(420px, 70%)' }} />
      <Card style={{ marginTop: space.lg }}>
        <Skeleton active title={{ width: '40%' }} paragraph={{ rows: 8 }} />
      </Card>
    </div>
  );
}

function Inaccessible({ onBack, message }: { onBack: () => void; message?: string }) {
  const { t } = useT();
  return (
    <div>
      <PageHeader
        title={t('Document inaccessible')}
        breadcrumb={[{ label: t('Recherche'), href: '/search' }, { label: t('Éditeur') }]}
        actions={<Button onClick={onBack}>{t('Retour')}</Button>}
      />
      <Card>
        <EmptyState icon="document" title={message ?? t('Document inaccessible')} />
      </Card>
    </div>
  );
}

/**
 * Éditeur natif collaboratif : charge la session, ouvre la connexion temps réel et affiche
 * l'éditeur, les commentaires et l'historique. Le serveur reste l'autorité (droits, taille,
 * débit) : le masquage des boutons en lecture seule n'est qu'ergonomique.
 */
export function EditorShell({ documentId }: { documentId: number }) {
  const { t } = useT();
  const router = useRouter();
  const [phase, setPhase] = useState<'loading' | 'ready' | 'notfound' | 'error'>('loading');
  const [session, setSession] = useState<GedCollabSession | null>(null);
  const [epoch, setEpoch] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setPhase('loading');
    setLoadError(null);
    try {
      const s = await editeurApi.getSession(documentId);
      setSession(s);
      setEpoch((n) => n + 1);
      setPhase('ready');
    } catch (e) {
      if (e instanceof ApiError && (e.status === 404 || e.status === 403)) {
        setPhase('notfound');
      } else {
        setLoadError(errorMessage(e, undefined, t));
        setPhase('error');
      }
    }
  }, [documentId, t]);

  useEffect(() => {
    void load();
  }, [load]);

  // Retour par l'historique quand il existe (recherche, espace, gouvernance…), sinon la fiche.
  const back = useCallback(() => goBackOr(router, `/documents/${documentId}`), [router, documentId]);
  const backToSearch = useCallback(() => goBackOr(router, '/search'), [router]);

  if (phase === 'loading' && !session) return <EditorSkeleton />;
  if (phase === 'notfound') return <Inaccessible onBack={backToSearch} />;
  if (phase === 'error') {
    return (
      <div>
        <PageHeader
          title={t('Éditeur indisponible')}
          breadcrumb={[{ label: t('Recherche'), href: '/search' }, { label: t('Éditeur') }]}
          actions={<Button onClick={backToSearch}>{t('Retour')}</Button>}
        />
        <LoadFailure title={t('Le document n’a pas pu être chargé.')} onRetry={load} />
        {loadError && <p role="note">{loadError}</p>}
      </div>
    );
  }
  if (!session) return <EditorSkeleton />;

  return (
    <>
      {phase === 'loading' && <EditorSkeleton />}
      {/* `key` : une session rechargée (restauration, import) repart d'un Y.Doc et d'un provider neufs. */}
      <div hidden={phase === 'loading'}>
        <EditorSession key={epoch} session={session} onReset={() => void load()} onBack={back} />
      </div>
    </>
  );
}

function EditorSession({
  session,
  onReset,
  onBack,
}: {
  session: GedCollabSession;
  onReset: () => void;
  onBack: () => void;
}) {
  const { documentId } = session;
  const { t } = useT();
  const { message } = useFeedback();
  const [collab, setCollab] = useState<{ ydoc: Y.Doc; provider: HocuspocusProvider } | null>(null);
  const [conn, setConn] = useState<ConnState>('connecting');
  const [everConnected, setEverConnected] = useState(false);
  const [synced, setSynced] = useState(false);
  const [unsynced, setUnsynced] = useState(0);
  const [presence, setPresence] = useState<PresenceUser[]>([]);
  const [inaccessible, setInaccessible] = useState(false);
  const [banner, setBanner] = useState<CloseBanner | null>(null);
  const providerRef = useRef<HocuspocusProvider | null>(null);
  const onResetRef = useRef(onReset);
  onResetRef.current = onReset;
  const attemptsRef = useRef(0);
  const retryTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const stableTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearRetry = useCallback(() => {
    if (retryTimerRef.current) clearInterval(retryTimerRef.current);
    retryTimerRef.current = null;
  }, []);
  const clearStable = useCallback(() => {
    if (stableTimerRef.current) clearTimeout(stableTimerRef.current);
    stableTimerRef.current = null;
  }, []);

  /** Reconnexion manuelle après abandon : le compteur repart à zéro. */
  const reconnect = useCallback(() => {
    clearRetry();
    attemptsRef.current = 0;
    setBanner(null);
    providerRef.current?.connect();
  }, [clearRetry]);

  useEffect(() => {
    attemptsRef.current = 0;
    const ydoc = new Y.Doc();
    // Jeton présenté à la dernière (re)connexion : un refus « session expirée » ne ferme que
    // cette session-là, pas celle d'une personne connectée entre-temps.
    let sentToken: string | null = null;
    const provider = new HocuspocusProvider({
      url: deriveWsUrl(session.wsPath, window.location, process.env.NEXT_PUBLIC_COLLAB_WS_URL),
      name: String(documentId),
      document: ydoc,
      // Fonction : le jeton est relu à chaque (re)connexion ; il voyage dans le protocole, pas dans l'URL.
      token: () => {
        sentToken = readSessionToken();
        return sentToken ?? '';
      },
      onStatus: ({ status }) => {
        if (status === WebSocketStatus.Connected) {
          setConn('connected');
          setEverConnected(true);
          // Connexion stable : le compteur de tentatives repart à zéro.
          clearStable();
          stableTimerRef.current = setTimeout(() => {
            attemptsRef.current = 0;
            stableTimerRef.current = null;
          }, STABLE_CONNECTION_MS);
        } else {
          clearStable();
          setConn(status === WebSocketStatus.Connecting ? 'connecting' : 'disconnected');
        }
      },
      onSynced: ({ state }) => setSynced(state),
      onUnsyncedChanges: ({ number }) => setUnsynced(number),
      onAuthenticationFailed: () => {
        setInaccessible(true);
        provider.disconnect();
      },
      onClose: ({ event }) => {
        const kind = interpretCloseCode(event?.code, event?.reason);
        if (kind === 'session-expired') {
          provider.disconnect();
          redirectToLogin(sentToken);
        } else if (kind === 'unauthorized') {
          setInaccessible(true);
          provider.disconnect(); // pas de boucle de reconnexion sur un refus
        } else if (kind === 'structure') {
          // Jamais de reconnexion automatique : le Y.Doc local contient la modification refusée.
          provider.disconnect();
          clearRetry();
          setBanner({ type: 'structure' });
        } else if (kind === 'limit') {
          provider.disconnect(); // coupe la reconnexion automatique du provider (une par seconde)
          clearRetry();
          const action = closeAction(kind, attemptsRef.current);
          if (typeof action === 'object') {
            attemptsRef.current = action.attempt;
            const deadline = Date.now() + action.retryInMs;
            const remaining = () => Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
            setBanner({ type: 'retry', attempt: action.attempt, seconds: remaining() });
            retryTimerRef.current = setInterval(() => {
              const seconds = remaining();
              if (seconds > 0) {
                setBanner({ type: 'retry', attempt: action.attempt, seconds });
                return;
              }
              clearRetry();
              setBanner(null);
              provider.connect();
            }, 1000);
          } else {
            setBanner({ type: 'giveup' });
          }
        } else if (docRecreation(kind) === 'immediate') {
          provider.disconnect();
          onResetRef.current(); // salle réinitialisée : on recharge la session puis on se reconnecte
        }
      },
      onAwarenessChange: ({ states }) => {
        const seen = new Map<string, PresenceUser>();
        for (const s of states) {
          const u = s.user as { name?: string; color?: string; userGroupId?: number } | undefined;
          if (!u?.name) continue;
          const key = u.userGroupId != null ? `u${u.userGroupId}` : `c${s.clientId}`;
          if (!seen.has(key)) {
            seen.set(key, {
              clientId: s.clientId,
              userGroupId: u.userGroupId ?? null,
              name: u.name,
              color: u.color ?? presenceColor(u.userGroupId ?? s.clientId),
            });
          }
        }
        setPresence([...seen.values()]);
      },
    });
    providerRef.current = provider;
    setCollab({ ydoc, provider });
    return () => {
      clearRetry();
      clearStable();
      providerRef.current = null;
      try {
        provider.destroy();
      } catch {
        /* déjà détruit */
      }
      ydoc.destroy();
      setCollab(null);
    };
  }, [documentId, session.wsPath, clearRetry, clearStable]);

  // Avertit avant de quitter avec des modifications pas encore reçues par le serveur.
  useEffect(() => {
    if (unsynced === 0) return;
    const h = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [unsynced]);

  // Droit d’écriture retiré pendant la session : le serveur refuse les saisies sans fermer la
  // connexion. Des modifications qui restent sans accusé font relire la session.
  const waiting = awaitsAcknowledgement({ readOnly: session.mode === 'read', conn, unsynced });
  useEffect(() => {
    if (!waiting) return;
    let alive = true;
    const timer = setInterval(() => {
      editeurApi
        .getSession(documentId)
        .then((s) => {
          if (!alive || s.mode !== 'read') return;
          alive = false;
          message.warning(t('Vos droits ont changé : le document est désormais en lecture seule.'));
          onResetRef.current();
        })
        .catch(() => undefined);
    }, RIGHTS_RECHECK_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [waiting, documentId, message, t]);

  if (inaccessible) return <Inaccessible onBack={onBack} />;
  if (!collab) return <EditorSkeleton />;

  return (
    <EditorCanvas
      session={session}
      ydoc={collab.ydoc}
      provider={collab.provider}
      conn={conn}
      everConnected={everConnected}
      synced={synced}
      unsynced={unsynced}
      presence={presence}
      banner={banner}
      onReload={() => onResetRef.current()}
      onReconnect={reconnect}
      onBack={onBack}
    />
  );
}

function EditorCanvas({
  session,
  ydoc,
  provider,
  conn,
  everConnected,
  synced,
  unsynced,
  presence,
  banner,
  onReload,
  onReconnect,
  onBack,
}: {
  session: GedCollabSession;
  ydoc: Y.Doc;
  provider: HocuspocusProvider;
  conn: ConnState;
  everConnected: boolean;
  synced: boolean;
  unsynced: number;
  presence: PresenceUser[];
  banner: CloseBanner | null;
  onReload: () => void;
  onReconnect: () => void;
  onBack: () => void;
}) {
  const tr = useT();
  const { t, tn, dir, format } = tr;
  const { documentId, me } = session;
  const readOnly = session.mode === 'read';
  const frozen = banner?.type === 'structure';
  const { message, confirm } = useFeedback();
  const notify = useNotify();
  const screens = Grid.useBreakpoint();
  const wide = screens.lg === true;

  const [panel, setPanel] = useState<Panel>(null);

  // `?assist=1` (création depuis un modèle) : ouvre le panneau de rédaction assistée au chargement.
  useEffect(() => {
    try {
      if (new URLSearchParams(window.location.search).get('assist') === '1') setPanel('drafting');
    } catch {
      /* URL illisible : panneau fermé */
    }
  }, []);
  const [draft, setDraft] = useState<CommentDraft | null>(null);
  const [openComments, setOpenComments] = useState(0);
  const [historyKey, setHistoryKey] = useState(0);
  // Numéro de la barre d'état : suit les versions créées depuis l'éditeur.
  const [versionNumber, setVersionNumber] = useState(session.currentVersionNumber);
  // Relu une fois, à la première synchronisation : après une restauration, la session relue à la
  // réinitialisation de la salle peut encore porter l'ancien numéro. Échec silencieux.
  const versionCheckedRef = useRef(false);
  const refreshVersionNumber = useCallback(() => {
    docVersionsApi
      .list(documentId)
      .then((rows) => setVersionNumber((n) => currentVersionNumber(rows, n)))
      .catch(() => undefined);
  }, [documentId]);
  useEffect(() => {
    if (!synced || versionCheckedRef.current) return;
    versionCheckedRef.current = true;
    refreshVersionNumber();
  }, [synced, refreshVersionNumber]);
  const [saveOpen, setSaveOpen] = useState(false);
  // Chaque ouverture de « Enregistrer une version » remonte la boîte (clé) : l'icône de chargement
  // d'un bouton AntD peut sinon rester à la réouverture.
  const [saveRound, setSaveRound] = useState(0);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState<null | 'import' | 'export'>(null);
  const [saveForm] = Form.useForm<{ summary?: string }>();
  const fileRef = useRef<HTMLInputElement>(null);

  // Traducteur courant lu à l'affichage de la liste des mentions (sans recréer l'éditeur au changement de langue).
  const trRef = useRef(tr);
  trRef.current = tr;

  const built = useMemo(() => {
    try {
      const base = createEditorExtensions({ mentionSuggestion: createMentionSuggestion(documentId, () => trRef.current) })
        // L'historique d'annulation est celui de la collaboration (Yjs), pas celui de ProseMirror.
        .filter((e) => e.name !== 'undoRedo' && e.name !== 'history')
        .map((e) => (e.name === 'starterKit' ? e.configure({ undoRedo: false }) : e));
      return {
        extensions: [
          ...base,
          Collaboration.configure({ document: ydoc, field: EDITOR_FRAGMENT }),
          CollaborationCaret.configure({
            provider,
            user: {
              name: me.name,
              userGroupId: me.userGroupId,
              color: presenceColor(me.userGroupId),
            },
            render: (user) => {
              const caret = document.createElement('span');
              caret.className = styles.caret ?? '';
              caret.style.borderColor = String(user.color);
              const label = document.createElement('span');
              label.className = styles.caretLabel ?? '';
              label.style.borderColor = String(user.color);
              label.textContent = String(user.name ?? '');
              caret.appendChild(label);
              return caret;
            },
            selectionRender: (user) => ({
              nodeName: 'span',
              class: styles.remoteSelection ?? '',
              style: `background-color: color-mix(in srgb, ${String(user.color)} 28%, transparent)`,
            }),
          }),
        ],
        error: null as string | null,
      };
    } catch (e) {
      return { extensions: [], error: errorMessage(e, t('Éditeur indisponible.'), t) };
    }
  }, [documentId, ydoc, provider, me.name, me.userGroupId, t]);

  const editor = useEditor(
    {
      immediatelyRender: false,
      editable: !readOnly,
      extensions: built.extensions,
      editorProps: {
        attributes: {
          role: 'textbox',
          'aria-multiline': 'true',
          'aria-label': readOnly ? t('Contenu du document (lecture seule)') : t('Contenu du document'),
          spellcheck: 'true',
          // La langue du CONTENU n'est pas celle de l'interface : inchangée (la direction suit le contenu).
          lang: 'fr',
        },
      },
    },
    [built],
  );

  // Le nom accessible suit la langue de l'interface sans recréer l'éditeur.
  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    editor.setOptions({
      editorProps: {
        attributes: {
          role: 'textbox',
          'aria-multiline': 'true',
          'aria-label': readOnly ? t('Contenu du document (lecture seule)') : t('Contenu du document'),
          spellcheck: 'true',
          lang: 'fr',
        },
      },
    });
  }, [editor, readOnly, t]);

  // Modification refusée : éditeur figé jusqu'au rechargement (pas de saisie sur un état divergent).
  useEffect(() => {
    editor?.setEditable(!readOnly && !frozen);
  }, [editor, readOnly, frozen]);

  // Compteur de commentaires ouverts (badge du bouton).
  useEffect(() => {
    const map = ydoc.getMap(COMMENTS_KEY);
    const refresh = () => {
      try {
        setOpenComments(listComments(ydoc).filter((c) => !c.resolved).length);
      } catch {
        setOpenComments(0);
      }
    };
    refresh();
    map.observeDeep(refresh);
    return () => map.unobserveDeep(refresh);
  }, [ydoc]);

  const startComment = useCallback(
    (ed: Editor) => {
      const d = makeDraft(ed);
      if (!d) {
        message.info(t('Sélectionnez d’abord le passage à commenter.'));
        return;
      }
      setDraft(d);
      setPanel('comments');
    },
    [message, t],
  );

  const closePanel = useCallback(() => {
    setPanel(null);
    setDraft(null);
  }, []);

  const doSave = async (summary?: string) => {
    setSaving(true);
    try {
      await waitSynced(provider);
      const r = await editeurApi.saveVersion(documentId, summary);
      if (!r.created) {
        message.info(t('Le contenu est identique à la version courante : aucune nouvelle version n’a été créée.'));
      } else {
        message.success(
          r.version
            ? t('Version {numero} enregistrée.', { numero: r.version.versionNumber })
            : t('Version enregistrée.'),
        );
        setHistoryKey((k) => k + 1);
      }
      setVersionNumber((n) => versionNumberAfterSave(n, r));
      setSaveOpen(false);
      saveForm.resetFields();
    } catch (e) {
      notify.error(e, t('Enregistrement de la version impossible.'));
    } finally {
      setSaving(false);
    }
  };

  const onPickFile = (file: File | undefined) => {
    if (fileRef.current) fileRef.current.value = '';
    if (!file) return;
    if (!/\.docx$/i.test(file.name)) {
      message.error(t('Choisissez un fichier au format DOCX.'));
      return;
    }
    confirm({
      title: t('Remplacer le contenu du document ?'),
      content: t(
        'Le contenu actuel sera remplacé, pour toutes les personnes connectées, par celui de « {fichier} ». Une version « Avant import DOCX » est créée automatiquement : vous pourrez la restaurer.',
        { fichier: file.name },
      ),
      okText: t('Remplacer le contenu'),
      danger: true,
      onOk: async () => {
        setBusy('import');
        try {
          const r = await editeurApi.importDocx(documentId, file);
          message.success(t('Le fichier DOCX a été importé.'));
          r.warnings.slice(0, 5).forEach((w) => message.warning(w));
          setHistoryKey((k) => k + 1);
          // L'import crée de nouvelles versions : numéro relu, sans bloquer.
          refreshVersionNumber();
        } catch (e) {
          notify.error(e, t('Import du DOCX impossible.'));
        } finally {
          setBusy(null);
        }
      },
    });
  };

  const doExport = async () => {
    setBusy('export');
    try {
      await waitSynced(provider);
      await editeurApi.exportDocx(documentId, session.label);
    } catch (e) {
      notify.error(e, t('Export du DOCX impossible.'));
    } finally {
      setBusy(null);
    }
  };

  const docMenu: MenuProps['items'] = [
    { key: 'import', label: t('Importer un DOCX…'), icon: <FileUp {...ICON} />, disabled: readOnly },
    { key: 'export', label: t('Exporter en DOCX'), icon: <FileDown {...ICON} /> },
  ];

  // Libellés d'état — annoncés par la région aria-live.
  const connLabel =
    conn === 'connected'
      ? t('Connecté')
      : conn === 'connecting'
        ? everConnected
          ? t('Reconnexion…')
          : t('Connexion…')
        : t('Hors ligne');
  const connTone = conn === 'connected' ? 'success' : conn === 'connecting' ? 'warning' : 'danger';
  const kind = saveKind({ readOnly, conn, synced, unsynced });
  // Heure du dernier enregistrement : posée quand des modifications en cours viennent d'être reçues par le serveur.
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const prevKind = useRef(kind);
  // Vrai dès que des modifications locales non synchronisées ont existé ; remis à faux après l'enregistrement.
  const dirtyRef = useRef(false);
  if (unsynced > 0) dirtyRef.current = true;
  useEffect(() => {
    if (shouldStampSaved(prevKind.current, kind, dirtyRef.current)) setSavedAt(new Date());
    if (kind === 'saved') dirtyRef.current = false;
    prevKind.current = kind;
  }, [kind]);

  const panelTitle =
    panel === 'history'
      ? t('Historique des versions')
      : panel === 'drafting'
        ? t('Rédiger avec l’IA')
        : t('Commentaires');
  const panelBody =
    panel === 'history' ? (
      <VersionHistoryPanel
        documentId={documentId}
        canRestore={!readOnly}
        refreshKey={historyKey}
        onRestored={(v) => {
          setVersionNumber(v.versionNumber);
          message.success(t('Version {numero} créée à partir de la restauration.', { numero: v.versionNumber }));
        }}
        onError={(m) => message.error(m)}
      />
    ) : panel === 'drafting' && editor ? (
      <DraftingPanel editor={editor} documentId={documentId} readOnly={readOnly} onClose={closePanel} />
    ) : panel === 'comments' && editor ? (
      <CommentsPanel
        editor={editor}
        ydoc={ydoc}
        documentId={documentId}
        me={me}
        canWrite={!readOnly}
        draft={draft}
        onDraftDone={() => setDraft(null)}
      />
    ) : null;

  if (built.error) {
    return (
      <div>
        <PageHeader title={session.label} actions={<Button onClick={onBack}>{t('Retour à la fiche')}</Button>} />
        <Alert type="error" showIcon message={t('L’éditeur n’a pas pu démarrer.')} description={built.error} />
      </div>
    );
  }

  const toggle = (p: Exclude<Panel, null>) => {
    setDraft(null);
    setPanel((cur) => (cur === p ? null : p));
  };

  // Menu « Plus » : les panneaux sont des bascules (l'état ouvert est dit par une coche et pour les lecteurs d'écran).
  const openMark = (p: Exclude<Panel, null>) =>
    panel === p ? (
      <>
        <Check {...ICON} aria-hidden="true" />
        <span className={styles.srOnly}> {t('(ouvert)')}</span>
      </>
    ) : undefined;
  const moreMenu: MenuProps['items'] = [
    {
      key: 'comments',
      icon: <MessageSquare {...ICON} />,
      label: openComments > 0 ? t('Commentaires ({nombre})', { nombre: openComments }) : t('Commentaires'),
      extra: openMark('comments'),
    },
    { key: 'history', icon: <History {...ICON} />, label: t('Historique'), extra: openMark('history') },
    { key: 'drafting', icon: <Sparkles {...ICON} />, label: t('Rédiger avec l’IA'), extra: openMark('drafting') },
    { type: 'divider' },
    ...(docMenu ?? []),
  ];

  return (
    <div className={styles.shell} data-editeur-root>
      <PageHeader
        title={session.label}
        breadcrumb={[{ label: `#${documentId}`, href: `/documents/${documentId}` }, { label: t('Éditeur') }]}
        actions={
          <>
            <Dropdown
              trigger={['click']}
              menu={{
                items: moreMenu,
                selectable: true,
                selectedKeys: panel ? [panel] : [],
                onClick: ({ key }) => {
                  if (key === 'import') fileRef.current?.click();
                  else if (key === 'export') void doExport();
                  else toggle(key as Exclude<Panel, null>);
                },
              }}
            >
              <Button
                loading={busy !== null}
                icon={<MoreHorizontal {...ICON} />}
                aria-haspopup="menu"
                aria-label={
                  openComments > 0
                    ? tn(openComments, 'Plus d’actions, {count} commentaire ouvert', 'Plus d’actions, {count} commentaires ouverts')
                    : t('Plus d’actions')
                }
              >
                {t('Plus')}
                {openComments > 0 && (
                  <Badge count={openComments} size="small" style={{ marginInlineStart: space.sm }} aria-hidden="true" />
                )}
              </Button>
            </Dropdown>
            {!readOnly && (
              <Button
                type="primary"
                icon={<Save {...ICON} />}
                onClick={() => {
                  setSaveRound((n) => n + 1);
                  setSaveOpen(true);
                }}
              >
                {t('Enregistrer une version')}
              </Button>
            )}
          </>
        }
      />

      <input
        ref={fileRef}
        type="file"
        hidden
        accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        aria-label={t('Fichier DOCX à importer')}
        onChange={(e) => onPickFile(e.target.files?.[0])}
      />

      {banner?.type === 'structure' && (
        <Alert
          className={styles.banner}
          type="error"
          showIcon
          role="alert"
          message={t('Modification incompatible.')}
          description={t(
            'Votre dernière modification est incompatible avec celle d’un collaborateur et n’a pas été enregistrée. Les modifications locales non synchronisées seront perdues. Rechargez le document.',
          )}
          action={
            <Button type="primary" onClick={onReload}>
              {t('Recharger')}
            </Button>
          }
        />
      )}
      {banner?.type === 'retry' && (
        <Alert
          className={styles.banner}
          type="warning"
          showIcon
          role="status"
          aria-live="polite"
          message={t('Limite de débit ou de taille atteinte.')}
          description={
            <>
              <span className={styles.srOnly}>
                {t('Reconnexion automatique en cours, tentative {tentative} sur {maximum}.', {
                  tentative: banner.attempt,
                  maximum: LIMIT_MAX_ATTEMPTS,
                })}{' '}
              </span>
              <span aria-hidden="true">
                {t('Reconnexion dans {secondes} s (tentative {tentative}/{maximum}).', {
                  secondes: banner.seconds,
                  tentative: banner.attempt,
                  maximum: LIMIT_MAX_ATTEMPTS,
                })}
              </span>{' '}
              {t('Vos dernières modifications n’ont peut-être pas été enregistrées.')}
            </>
          }
        />
      )}
      {banner?.type === 'giveup' && (
        <Alert
          className={styles.banner}
          type="error"
          showIcon
          role="alert"
          message={t('Connexion interrompue.')}
          description={t(
            'La limite de débit ou de taille reste dépassée. Vos dernières modifications n’ont peut-être pas été enregistrées.',
          )}
          action={<Button onClick={onReconnect}>{t('Reconnecter')}</Button>}
        />
      )}

      <div className={styles.statusBar}>
        <div className={styles.statusGroup}>
          {/* Région annoncée aux lecteurs d'écran à chaque changement d'état. */}
          <span role="status" aria-live="polite" className={styles.statusMarks}>
            <StateMark tone={connTone} spinning={conn === 'connecting'}>
              {connLabel}
            </StateMark>
            {kind && (
              <>
                {/* Les espaces donnent le texte « Connecté · Enregistré » (textContent) ; à l'écran
                    ceux de début et de fin d'un élément flex ne s'affichent pas : l'écart est celui
                    du `gap` du conteneur, une seule fois. */}
                <span aria-hidden="true">{' · '}</span>
                {kind === 'saved' && (
                  <StateMark tone="success" icon={<Check size={14} aria-hidden="true" />}>
                    {savedAt && !Number.isNaN(savedAt.getTime())
                      ? t('Enregistré à {heure}', { heure: format.time(savedAt) })
                      : t('Enregistré')}
                  </StateMark>
                )}
                {kind === 'saving' && (
                  <StateMark tone="brand" spinning>
                    {t('Enregistrement…')}
                  </StateMark>
                )}
                {kind === 'pending' && <StateMark tone="warning">{t('Modifications en attente de connexion')}</StateMark>}
              </>
            )}
          </span>
          {readOnly && <strong>{t('Lecture seule')}</strong>}
          <span>{t('Version {numero}', { numero: versionNumber })}</span>
        </div>
        <ul className={styles.presence} aria-label={t('Personnes connectées : {personnes}', {
            personnes: presence.map((p) => p.name).join(', ') || t('aucune'),
          })}
        >
          {presence.slice(0, 6).map((p) => (
            <li
              key={p.clientId}
              className={styles.avatar}
              style={{ borderColor: p.color }}
              title={p.userGroupId === me.userGroupId ? t('{nom} (vous)', { nom: p.name }) : p.name}
            >
              <span aria-hidden="true">{initials(p.name)}</span>
              <span className={styles.srOnly}>{p.name}</span>
            </li>
          ))}
          {presence.length > 6 && (
            <li className={`${styles.avatar} ${styles.avatarMore}`} title={presence.slice(6).map((p) => p.name).join(', ')}>
              +{presence.length - 6}
            </li>
          )}
        </ul>
      </div>

      {editor ? (
        <EditorToolbar
          editor={editor}
          readOnly={readOnly}
          canComment={!readOnly}
          onComment={() => startComment(editor)}
        />
      ) : null}

      <div className={styles.body}>
        <div className={styles.main}>
          <div className={`${styles.paper} ${readOnly ? styles.paperReadonly : ''}`}>
            {editor ? <EditorContent editor={editor} /> : <Skeleton active paragraph={{ rows: 8 }} />}
          </div>
        </div>

        {wide && panel && (
          <aside
            className={styles.aside}
            aria-label={panelTitle}
            onKeyDown={(e) => {
              if (e.key === 'Escape') closePanel();
            }}
          >
            <div className={styles.panelHead}>
              <h2 className={styles.panelTitle}>{panelTitle}</h2>
              <Button type="text" aria-label={t('Fermer le panneau')} icon={<X {...ICON} />} onClick={closePanel} />
            </div>
            <div className={styles.panelBody}>{panelBody}</div>
          </aside>
        )}
      </div>

      {!wide && (
        <Drawer
          title={panelTitle}
          // Panneau latéral « de fin » : à droite en LTR, à gauche en RTL.
          placement={dir === 'rtl' ? 'left' : 'right'}
          width="min(420px, 100vw)"
          open={panel !== null}
          onClose={closePanel}
          destroyOnHidden
          keyboard
        >
          {panelBody}
        </Drawer>
      )}

      <Modal
        key={saveRound}
        title={t('Enregistrer une version')}
        open={saveOpen}
        okText={t('Enregistrer')}
        cancelText={t('Annuler')}
        confirmLoading={saving}
        // Avec une icône, AntD remplace directement l’icône au lieu d’animer celle du chargement,
        // qui sinon peut rester dans le bouton (et dans son nom accessible) après un échec.
        okButtonProps={{ icon: <Save {...ICON} /> }}
        onCancel={() => !saving && setSaveOpen(false)}
        onOk={() => saveForm.submit()}
        destroyOnHidden
        forceRender
      >
        <Form form={saveForm} layout="vertical" onFinish={(v) => void doSave(v.summary)}>
          {/* Au-dessus du champ : sous lui, le compteur de caractères recouvre l’aide. */}
          <p>{t('Si le contenu est identique à la version courante, aucune version n’est créée.')}</p>
          <Form.Item name="summary" label={t('Résumé des modifications (facultatif)')}>
            <Input.TextArea rows={3} maxLength={300} showCount placeholder={t('Ex. : relecture du chapitre 2')} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
