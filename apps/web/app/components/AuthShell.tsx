'use client';

import '@ant-design/v5-patch-for-react-19';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Drawer, Grid, Layout, Menu, Spin, type MenuProps } from 'antd';
import { getBadges, type BadgeCounts } from '../lib/courriers';
import { apiJson } from '../lib/api';
import type { Me } from '../lib/auth';
import { loginUrlForCurrentPage, postLoginPath } from '../lib/session';
import { closeSession, handleForeignTokenChange, handleRestoredPage } from '../lib/tenant-session';
import { isPlatformToken } from '../lib/token-claims';
import { icons } from '../theme/icons';
import {
  allowedNavKeys,
  getModules,
  activeItem,
  isNavItemAllowed,
  isRouteDenied,
  moduleOfPath,
  type NavItem,
  type NavModule,
} from './nav';
import { AccessDenied } from './AccessDenied';
import { useT } from '../i18n/LocaleProvider';
import type { TFunction } from '../i18n/types';
import { Logo, LogoIcon } from './BrandMark';
import { TopBar } from './TopBar';
import { UserMenu } from './UserMenu';
import { SuspensionNotice } from './SuspensionNotice';
import { CommandPalette } from './CommandPalette';
import { LoadFailure } from './LoadFailure';
import { SkipLink } from './SkipLink';
import {
  applyRefreshedMe,
  endSession,
  identityIsStale,
  isAbortError,
  isPublicPath,
  isSessionExpired,
  meResponseFate,
  needsMe,
  observeToken,
  shouldRefreshMe,
  type AuthSession,
} from './auth-shell-logic';
import dynamic from 'next/dynamic';
import { hasAssistantMenu } from './assistant/_lib/access';
import { pageContextFromPath } from './assistant/_lib/page-context';
import { useAssistantShortcut } from './assistant/useAssistantShortcut';

// Panneau de l'assistant : chargé à la demande, côté client seulement (jamais pour qui n'a pas le menu).
const AssistantDrawer = dynamic(() => import('./assistant/AssistantDrawer').then((m) => m.AssistantDrawer), {
  ssr: false,
});

const { Content } = Layout;

const COLLAPSE_KEY = 'da-sider-collapsed';

/** Intervalle de rafraîchissement des badges de menu (§04.7 : 120 s dans la source). */
const BADGE_POLL_MS = 120_000;

/** Entrées de menu porteuses d'un compteur (§04.7) → clé du compteur renvoyé par /courriers/badges. */
const BADGE_KEY_BY_MENU: Record<string, keyof BadgeCounts> = {
  '/courriers/controle': 'controle',
  '/courriers/validation': 'validation',
  '/courriers/suivi': 'suivi',
  '/courriers/parapheur': 'parapheur',
  '/courriers/integration-decharge': 'decharge',
  '/courriers/documents-scannes': 'scans',
};

/** Compteur d'un écran (0 = rien à afficher). */
function countOf(item: NavItem, badges: BadgeCounts | null): number {
  const badgeKey = BADGE_KEY_BY_MENU[item.key];
  return badgeKey && badges ? badges[badgeKey] : 0;
}

/**
 * Modules visibles pour l'utilisateur : chaque groupe ne garde que les écrans autorisés
 * (`isNavItemAllowed`), les groupes puis les modules vides disparaissent.
 */
function useVisibleModules(me: Me | null, t: TFunction): NavModule[] {
  return useMemo(
    () =>
      getModules(t).map((module) => ({
        ...module,
        groups: module.groups
          .map((group) => ({
            ...group,
            items: group.items.filter((item) => isNavItemAllowed(item, me)),
          }))
          .filter((group) => group.items.length > 0),
      })).filter((module) => module.groups.length > 0),
    [me, t],
  );
}

/**
 * Items du panneau : les écrans du module courant, regroupés par geste (Traiter, Suivre…).
 *
 * Le libellé reste une CHAÎNE, compteur ou pas ; le compteur passe par `extra`, le mécanisme
 * prévu par AntD pour l'aligner à droite. Un compteur nul n'affiche rien.
 */
function usePanelItems(
  module: NavModule | undefined,
  badges: BadgeCounts | null,
  t: TFunction,
): MenuProps['items'] {
  return useMemo(
    () =>
      (module?.groups ?? []).map((group) => ({
        type: 'group' as const,
        key: `groupe:${module?.id}:${group.label}`,
        label: group.label,
        children: group.items.map((item) => {
          const count = countOf(item, badges);
          return {
            key: item.key,
            label: item.label,
            extra:
              count > 0 ? (
                <span className="da-count" aria-label={t('{n} à traiter', { n: count })}>
                  {count > 99 ? '99+' : count}
                </span>
              ) : undefined,
          };
        }),
      })),
    [module, badges, t],
  );
}

/**
 * Redirection du garde d'authentification.
 *
 * En dev on force une navigation document (`window.location.replace`) au lieu de
 * `router.replace` : une navigation client déclenchée PENDANT une compilation à la
 * demande peut voir sa transition React abandonnée par le rebuild HMR qui suit la
 * compilation — l'utilisateur reste alors bloqué sur le spinner au tout premier
 * lancement, jusqu'à un rechargement manuel (Ctrl+F5). Une navigation document est
 * insensible à ce rebuild : elle recharge la page cible quoi qu'il arrive.
 *
 * En prod, `router.replace` : navigation client instantanée, aucune compilation en
 * jeu, donc aucun risque de transition avalée.
 */
function gotoAuth(router: ReturnType<typeof useRouter>, href: string) {
  if (process.env.NODE_ENV === 'development') {
    window.location.replace(href);
  } else {
    router.replace(href);
  }
}

/** Jeton de session courant (`null` hors navigateur ou stockage indisponible). */
function readToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem('token');
  } catch {
    return null;
  }
}

/**
 * Lecture annulable de `/auth/me`. Même requête que `getMe()` (lib/auth), qui ne prend pas de
 * signal : `apiJson` transmet `init.signal` à `fetch` et relance l'`AbortError` telle quelle.
 */
function fetchMe(signal: AbortSignal): Promise<Me> {
  return apiJson<Me>('/auth/me', { signal });
}

/**
 * Rail des modules : la toile verte. Un bouton par module, son icône et son libellé court ;
 * le cumul des compteurs du module s'affiche sur le bouton, sans quoi quitter le module
 * (ou replier le panneau) masquerait l'alerte.
 */
function ModuleRail({
  modules,
  currentId,
  badges,
  onPick,
  footer,
}: {
  modules: NavModule[];
  currentId: string | undefined;
  badges: BadgeCounts | null;
  onPick: (id: string) => void;
  footer?: ReactNode;
}) {
  const { t } = useT();
  return (
    <nav className="da-rail" aria-label={t('Modules')}>
      {modules.map((module) => {
        const Glyph = icons[module.icon];
        const total = module.groups.reduce(
          (sum, group) => sum + group.items.reduce((s, item) => s + countOf(item, badges), 0),
          0,
        );
        const current = module.id === currentId;
        return (
          <button
            key={module.id}
            type="button"
            className="da-rail-btn"
            aria-current={current ? 'true' : undefined}
            aria-label={
              total > 0 ? t('{label}, {n} à traiter', { label: module.label, n: total }) : module.label
            }
            title={module.label}
            onClick={() => onPick(module.id)}
          >
            <Glyph size={20} strokeWidth={1.75} aria-hidden />
            {module.short}
            {total > 0 && (
              <span className="da-rail-count" aria-hidden>
                {total > 99 ? '99+' : total}
              </span>
            )}
          </button>
        );
      })}
      {footer}
    </nav>
  );
}

/** Auth guard + chrome applicatif responsive. Rend la route /login nue. */
export function AuthShell({ children }: { children: ReactNode }) {
  const { t, dir } = useT();
  const pathname = usePathname();
  const router = useRouter();
  const screens = Grid.useBreakpoint();
  const isMobile = !screens.lg;

  const [ready, setReady] = useState(false);
  // Session d'exploitant (jeton `platform`) : pas d'identité de tenant (/auth/me), la zone /platform
  // porte sa propre coque. `null` tant que le jeton n'a pas été lu côté navigateur.
  const [platformSession, setPlatformSession] = useState<boolean | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  // Échec de /auth/me autre qu'une session expirée : on le dit, on ne montre pas tous les menus.
  const [meFailed, setMeFailed] = useState(false);
  const [meAttempt, setMeAttempt] = useState(0);
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  // Écran nu (sans coque ni identité) : connexion et pages publiques à lien d'e-mail
  // (invitation, réinitialisation, preuve d'adresse). Une session déjà ouverte n'y est pas redirigée.
  const isPublic = isPublicPath(pathname);
  const isLogin = pathname === '/login';
  const isBare = isLogin || isPublic;

  const [badges, setBadges] = useState<BadgeCounts | null>(null);
  const modules = useVisibleModules(me, t);
  const paletteKeys = useMemo(() => allowedNavKeys(me), [me]);
  // Écran de menu sans droit : la page n'est pas montée.
  const denied = isRouteDenied(pathname, me);

  // Module affiché dans le panneau. Initialisé sur celui de la route courante — sinon on
  // arriverait sur un panneau qui ne montre pas où l'on est. Cliquer un autre module du rail
  // FEUILLETTE ses écrans sans naviguer : on ne quitte l'écran courant qu'en choisissant le
  // suivant.
  const routeModuleId = moduleOfPath(pathname, t)?.id;
  const [browsedId, setBrowsedId] = useState<string | undefined>(routeModuleId);

  // Navigation vers un autre module (lien direct, palette de commandes…) : le panneau suit.
  useEffect(() => {
    if (routeModuleId) setBrowsedId(routeModuleId);
  }, [routeModuleId, pathname]);

  // Module effectivement affiché : celui qu'on feuillette s'il est visible pour l'utilisateur,
  // sinon le premier auquel il a droit (écran hors menu, droits réduits).
  const panelModule = modules.find((m) => m.id === browsedId) ?? modules[0];
  const panelItems = usePanelItems(panelModule, badges, t);
  const selectedKey = activeItem(pathname, t)?.key ?? pathname;

  // Restaure l'état replié du panneau (desktop). Sans préférence enregistrée, un écran
  // étroit (< 1300 px) démarre panneau replié : les listes y tiennent alors sans défilement
  // horizontal. Ce choix par défaut n'est pas persisté — seul un clic de l'utilisateur l'est.
  useEffect(() => {
    const stored = window.localStorage.getItem(COLLAPSE_KEY);
    setCollapsed(stored === null ? window.innerWidth < 1300 : stored === '1');
  }, []);

  const setCollapsedPersisted = useCallback((next: boolean) => {
    window.localStorage.setItem(COLLAPSE_KEY, next ? '1' : '0');
    setCollapsed(next);
  }, []);

  const toggleCollapsed = useCallback(() => {
    setCollapsed((c) => {
      window.localStorage.setItem(COLLAPSE_KEY, c ? '0' : '1');
      return !c;
    });
  }, []);

  // Choix d'un module dans le rail. Panneau replié : le rail est la seule navigation visible,
  // le clic rouvre donc le panneau sur ce module au lieu de ne rien montrer.
  const pickModule = useCallback(
    (id: string) => {
      setBrowsedId(id);
      if (collapsed) setCollapsedPersisted(false);
    },
    [collapsed, setCollapsedPersisted],
  );

  // Jeton changé dans un AUTRE onglet (événement `storage`, jamais émis dans l'onglet qui écrit) :
  // on rejoue tout de suite les deux effets de session ci-dessous, ceux qui tournent déjà à chaque
  // changement de route (garde d'authentification, `observeToken` / `identityIsStale`).
  const [tokenTick, setTokenTick] = useState(0);
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      // Autre onglet : connexion, changement de tenant ou déconnexion. L'état de cet onglet (caches,
      // sessionStorage, écrans montés) est celui de la session précédente : purge puis rechargement.
      if (handleForeignTokenChange(e, () => window.location.reload())) return;
      if (e.key === 'token') setTokenTick((n) => n + 1);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Retour arrière vers une page gardée en mémoire par le navigateur : elle a manqué l'événement
  // `storage`. Jeton de référence : celui du montage, puis celui avec lequel l'identité affichée a été
  // lue (jamais celui du départ de la page : une bascule l'a déjà remplacé).
  const builtWithRef = useRef<string | null>(null);
  useEffect(() => {
    builtWithRef.current = readToken();
    const onPageShow = (e: PageTransitionEvent) => {
      handleRestoredPage(e, builtWithRef.current, readToken(), () => window.location.reload());
    };
    window.addEventListener('pageshow', onPageShow);
    return () => window.removeEventListener('pageshow', onPageShow);
  }, []);

  // Auth guard : jeton absent ou écran de connexion (comportement conservé à l'identique).
  useEffect(() => {
    const token = typeof window !== 'undefined' ? window.localStorage.getItem('token') : null;
    if (isPublic) return;
    const platform = isPlatformToken(token);
    if (!isLogin) setPlatformSession(platform);
    if (isLogin) {
      if (token) gotoAuth(router, platform ? '/platform' : postLoginPath(window.location.search));
      return;
    }
    // Un exploitant sans tenant n'a d'écran que sa console.
    if (platform && !(pathname === '/platform' || pathname.startsWith('/platform/'))) {
      gotoAuth(router, '/platform');
      return;
    }
    if (!token) {
      // Première visite sans jeton : on garde la page demandée pour y revenir après connexion.
      gotoAuth(router, loginUrlForCurrentPage());
    }
  }, [pathname, isLogin, isPublic, router, tokenTick]);

  // Garde de session des lectures de /auth/me : chaque lecture est estampillée de la session
  // (jeton + génération) de son départ, et sa réponse n'agit que si la session n'a pas changé
  // (`meResponseFate`). La génération avance à la déconnexion et à chaque changement de jeton
  // observé ; `identityGenRef` retient la session dans laquelle l'identité affichée a été lue.
  const sessionRef = useRef<AuthSession>({ token: null, generation: 0 });
  const identityGenRef = useRef<number | null>(null);
  // Lectures en vol, annulées à la déconnexion.
  const meReadsRef = useRef(new Set<AbortController>());
  const currentSession = useCallback((): AuthSession => {
    sessionRef.current = observeToken(sessionRef.current, readToken());
    return sessionRef.current;
  }, []);
  const startMeRead = useCallback(() => {
    const stamp = currentSession();
    const controller = new AbortController();
    meReadsRef.current.add(controller);
    const promise = fetchMe(controller.signal).finally(() => meReadsRef.current.delete(controller));
    return { stamp, controller, promise };
  }, [currentSession]);
  // Identité retirée : écran d'attente (jamais la coque sans identité, donc sans filtre de menus).
  const dropIdentity = useCallback(() => {
    identityGenRef.current = null;
    setMe(null);
    setReady(false);
  }, []);

  // Identité (/auth/me) : demandée seulement si elle est inconnue — premier chargement, après
  // connexion, ou clic sur « Réessayer » —, jamais à chaque changement de page.
  const hasMe = me != null;
  useEffect(() => {
    const session = currentSession();
    if (!needsMe({ isLogin: isBare, hasToken: session.token !== null && !isPlatformToken(session.token), hasMe })) return;
    let cancelled = false;
    setReady(false);
    setMeFailed(false);
    const read = startMeRead();
    // Réponse d'une autre session : jetée ; si un jeton est là (autre utilisateur), relue avec lui.
    const fate = () =>
      meResponseFate(read.stamp, currentSession(), {
        cancelled,
        identityGeneration: identityGenRef.current,
      });
    read.promise
      .then((data) => {
        const f = fate();
        if (f === 'reread') setMeAttempt((n) => n + 1);
        if (f !== 'apply') return;
        identityGenRef.current = read.stamp.generation;
        builtWithRef.current = read.stamp.token;
        setMe(data);
        setReady(true);
      })
      .catch((e: unknown) => {
        const f = fate();
        if (f === 'reread') setMeAttempt((n) => n + 1);
        if (f !== 'apply' || isAbortError(e)) return;
        // Session expirée : les clients d'API redirigent déjà vers la connexion, l'attente continue.
        if (isSessionExpired(e)) return;
        setMeFailed(true);
        setReady(true);
      });
    return () => {
      cancelled = true;
      read.controller.abort();
    };
  }, [isBare, hasMe, meAttempt, currentSession, startMeRead]);

  const retryMe = useCallback(() => setMeAttempt((n) => n + 1), []);

  // Rafraîchissement d'arrière-plan à chaque changement de route : droits et menus suivent la
  // session. On garde le `me` affiché, on le remplace quand la réponse arrive ; un échec est
  // silencieux (un 401 est déjà traité par les clients d'API). Lit `me` par ref : seul un
  // changement de route le déclenche, pas l'arrivée du premier `me`. Une réponse d'une autre
  // session (déconnexion, autre jeton) n'agit jamais (`meResponseFate`) ; une identité lue dans une
  // autre session que la courante est relue au premier plan, pas gardée.
  const meRef = useRef(me);
  meRef.current = me;
  useEffect(() => {
    const session = currentSession();
    if (!shouldRefreshMe({ isLogin: isBare, hasToken: session.token !== null && !isPlatformToken(session.token), hasMe: meRef.current != null }))
      return;
    const stale = identityIsStale({
      hasMe: true,
      identityGeneration: identityGenRef.current,
      generation: session.generation,
    });
    if (stale) {
      dropIdentity();
      return;
    }
    let cancelled = false;
    const read = startMeRead();
    read.promise
      .then((data) => {
        const f = meResponseFate(read.stamp, currentSession(), {
          cancelled,
          identityGeneration: identityGenRef.current,
        });
        if (f === 'reread') dropIdentity();
        if (f === 'apply') setMe((prev) => applyRefreshedMe(prev, data));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      read.controller.abort();
    };
  }, [pathname, tokenTick, isBare, currentSession, startMeRead, dropIdentity]);

  // Après un changement d'écran (pas au premier rendu), le focus revient au contenu : le clavier
  // et les lecteurs d'écran repartent du contenu, pas du menu qui vient d'être activé.
  const contentRef = useRef<HTMLDivElement>(null);
  const lastPath = useRef(pathname);
  useEffect(() => {
    if (lastPath.current === pathname) return;
    lastPath.current = pathname;
    contentRef.current?.focus({ preventScroll: true });
  }, [pathname]);

  // Badges de menu (§04.7) : compteurs rafraîchis par polling une fois l'utilisateur connu.
  // Erreur = badges inchangés (dégradation silencieuse, comme la source qui retourne 0).
  const authenticated = me != null;
  useEffect(() => {
    if (isBare || !authenticated) return;
    let cancelled = false;
    const tick = () =>
      getBadges()
        .then((b) => {
          if (!cancelled) setBadges(b);
        })
        .catch(() => undefined);
    void tick();
    const timer = window.setInterval(tick, BADGE_POLL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [isBare, authenticated]);

  // Raccourci global de la palette de commandes (⌘K / Ctrl+K).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Assistant : bouton, raccourci et panneau n'existent que si le menu `/assistant` est détenu (refus par défaut).
  const assistantEnabled = hasAssistantMenu(me?.menuKeys);
  const assistantContext = useMemo(() => pageContextFromPath(pathname), [pathname]);
  useEffect(() => {
    if (!assistantEnabled) setAssistantOpen(false);
  }, [assistantEnabled]);
  const toggleAssistant = useCallback(() => setAssistantOpen((o) => !o), []);
  useAssistantShortcut(assistantEnabled && !isBare, toggleAssistant);

  const navigate = useCallback(
    (key: string) => {
      router.push(key);
      setDrawerOpen(false);
    },
    [router],
  );

  const logout = useCallback(() => {
    // Toute lecture de /auth/me partie avant ce point est périmée : nouvelle génération (sa réponse
    // sera refusée, même après reconnexion avec un jeton identique) et requête annulée.
    sessionRef.current = endSession(sessionRef.current);
    for (const read of meReadsRef.current) read.abort();
    meReadsRef.current.clear();
    // Jeton ET tout état de tenant (stockage navigateur, caches en mémoire) : rien ne reste pour la session suivante.
    closeSession();
    setPlatformSession(null);
    // L'assistant ne survit pas à la déconnexion : panneau fermé, état du chat (propre à l'utilisateur) détruit.
    setAssistantOpen(false);
    // Rien de l'ancien utilisateur ne reste : identité, compteurs ; écran d'attente jusqu'à /login.
    dropIdentity();
    setBadges(null);
    router.replace('/login');
  }, [router, dropIdentity]);

  if (isBare) return <>{children}</>;
  // Console exploitant : coque propre à la zone /platform, aucune identité de tenant à charger.
  if (platformSession === true) return <>{children}</>;
  if (meFailed) {
    // /auth/me a échoué (hors session expirée) : sans identité, on ne devine pas les menus.
    return (
      <div
        style={{
          display: 'grid',
          placeItems: 'center',
          minHeight: '100vh',
          background: 'var(--ant-color-bg-layout)',
        }}
      >
        <LoadFailure title={t('Votre session n’a pas pu être chargée')} onRetry={retryMe} />
      </div>
    );
  }
  if (!ready) {
    // Écran d'attente : première surface vue à chaque session.
    return (
      <div
        role="status"
        style={{
          display: 'grid',
          placeItems: 'center',
          minHeight: '100vh',
          gap: 16,
          background: 'var(--ant-color-bg-layout)',
        }}
      >
        <LogoIcon size={46} />
        <Spin aria-hidden />
        <span className="da-sr-only">{t('Chargement…')}</span>
      </div>
    );
  }

  // Panneau des écrans du module feuilleté. Le bandeau du logo est hors du conteneur qui
  // défile : il ne bouge pas, et l'ascenseur commence sous lui.
  const panel = (
    <div className="da-panel">
      <div className="da-panel-brand">
        <Link
          href="/"
          onClick={() => setDrawerOpen(false)}
          aria-label={t('Accueil')}
          style={{ display: 'inline-flex' }}
        >
          <Logo height={26} />
        </Link>
      </div>
      <nav className="da-panel-scroll" aria-label={panelModule?.label ?? t('Écrans')}>
        <Menu
          mode="inline"
          selectedKeys={[selectedKey]}
          items={panelItems}
          onClick={({ key }) => navigate(key)}
        />
      </nav>
    </div>
  );

  return (
    <>
      <SkipLink />
      <Layout style={{ minHeight: '100vh' }} hasSider={!isMobile}>
        {!isMobile && (
          <aside className="da-nav">
            <ModuleRail
              modules={modules}
              // Panneau replié : aucun module n'est « ouvert », le rail désigne celui de l'écran courant.
              currentId={collapsed ? routeModuleId : panelModule?.id}
              badges={badges}
              onPick={pickModule}
              footer={<UserMenu me={me} onLogout={logout} variant="rail" />}
            />
            {!collapsed && panel}
          </aside>
        )}

        <Layout style={{ background: 'var(--ant-color-bg-layout)', minWidth: 0 }}>
          <TopBar
            me={me}
            collapsed={collapsed}
            onToggleSider={toggleCollapsed}
            onOpenMenu={() => setDrawerOpen(true)}
            onOpenPalette={() => setPaletteOpen(true)}
            onLogout={logout}
            onOpenAssistant={assistantEnabled ? () => setAssistantOpen(true) : undefined}
          />
          <Content>
            <div id="contenu" ref={contentRef} tabIndex={-1} className="da-page da-main-target">
              <SuspensionNotice />
              {denied ? <AccessDenied /> : children}
            </div>
          </Content>
        </Layout>

        <Drawer
          // Le tiroir se place côté début : AntD ne retourne pas `left`/`right` en RTL.
          placement={dir === 'rtl' ? 'right' : 'left'}
          open={isMobile && drawerOpen}
          onClose={() => setDrawerOpen(false)}
          // Rail (80) + panneau (216) : la même navigation qu'au bureau, rangée dans le tiroir.
          width={296}
          styles={{
            body: { padding: 0, display: 'flex' },
            header: { display: 'none' },
          }}
        >
          <div className="da-nav da-nav-drawer">
            <ModuleRail
              modules={modules}
              currentId={panelModule?.id}
              badges={badges}
              onPick={setBrowsedId}
            />
            {panel}
          </div>
        </Drawer>

        <CommandPalette
          open={paletteOpen}
          onClose={() => setPaletteOpen(false)}
          allowedKeys={paletteKeys}
          onLogout={logout}
          onOpenAssistant={assistantEnabled ? () => setAssistantOpen(true) : undefined}
        />

        {assistantEnabled && (
          <AssistantDrawer
            key={`${me?.tenant?.tenantId ?? 0}:${me?.username}`}
            open={assistantOpen}
            onClose={() => setAssistantOpen(false)}
            pageContext={assistantContext}
          />
        )}
      </Layout>
    </>
  );
}
