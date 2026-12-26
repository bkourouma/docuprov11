'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { Button, Skeleton, Space, Tooltip, Typography } from 'antd';
import { PageHeader } from '../components/PageHeader';
import { LinkButton } from '../components/LinkButton';
import { HeroBanner } from '../components/HeroBanner';
import { LoadFailure } from '../components/LoadFailure';
import { AccessDenied } from '../components/AccessDenied';
import { DashboardSkeleton } from '../components/skeletons';
import { ModaleAjoutWidget } from '../components/dashboard/ModaleAjoutWidget';
import { useConfirm, useNotify } from '../components/feedback';
import { useT } from '../i18n/LocaleProvider';
import { useLeaveGuard } from '../lib/useLeaveGuard';
import { icons, iconDefaults } from '../theme/icons';
import { fontSize } from '../theme/tokens';
import { PeriodFilter, presetToPeriod, type PeriodState } from './components/PeriodFilter';
import { rendreWidget, widgetConnu, type ContexteWidget } from './components/widget-registry';
import {
  fetchAgencement,
  fetchOverview,
  resetAgencement,
  saveAgencement,
  type AgencementResponse,
  type AnalyticsFilter,
  type AnalyticsOverview,
  type Basis,
  type Granularity,
  type WidgetDefinition,
  type WidgetPlacement,
  type WidgetResolu,
} from './lib/api';
import {
  agencementsIdentiques,
  deplacerWidget,
  fusionnerPositions,
  type SensDeplacement,
  resserrerChiffresCles,
} from './lib/agencement';
import { estRefus } from './lib/acces';
import { libellePeriode } from './lib/periode';

// react-grid-layout mesure le DOM au montage : jamais de rendu serveur.
const GrilleWidgets = dynamic(
  () => import('../components/dashboard/GrilleWidgets').then((m) => m.GrilleWidgets),
  { ssr: false, loading: () => <Skeleton active paragraph={{ rows: 8 }} /> },
) as typeof import('../components/dashboard/GrilleWidgets').GrilleWidgets;

/**
 * Tableau de bord Docu-Archives — **personnalisable par utilisateur**, comme son homologue
 * courrier (`/courriers/tableau-de-bord`), dont il reprend l'architecture et les composants de
 * grille.
 *
 * Une différence de fond avec le module courrier : **tous les widgets se nourrissent du même
 * agrégat** `POST /analytics/overview`. Il n'y a donc pas de chargement à la carte — ajouter ou
 * retirer un widget ne change pas les requêtes émises, seulement ce qui est dessiné. C'est ce qui
 * permet de garder l'écran à une seule requête malgré neuf widgets.
 *
 * Le mode édition reste explicite : hors de lui, la grille est figée, pour qu'un glissement
 * accidentel ne modifie pas une mise en page qu'on croit stable.
 */
export default function DashboardsPage() {
  const lang = useT();
  const { t } = lang;
  const router = useRouter();
  const notify = useNotify();
  const { confirm, ask } = useConfirm();

  const [agencement, setAgencement] = useState<AgencementResponse | null>(null);
  /** Vrai quand la lecture de l'agencement a échoué : on le dit, au lieu d'un squelette sans fin. */
  const [agencementEchec, setAgencementEchec] = useState(false);
  /** Copie de travail du mode édition — le serveur n'est touché qu'à l'enregistrement. */
  const [brouillon, setBrouillon] = useState<WidgetResolu[] | null>(null);
  /**
   * Agencement de référence du mode édition, pour savoir s'il y a quelque chose à perdre. C'est
   * l'agencement enregistré, remis en forme par la grille tant que l'utilisateur n'a rien touché
   * (voir `majPositions`) : sans cela, le tassement que la grille applique à l'entrée en édition
   * passait pour une modification.
   */
  const [reference, setReference] = useState<WidgetResolu[] | null>(null);
  /** Vrai dès que l'utilisateur a agi sur la grille (glisser, redimensionner, déplacer, ajouter, retirer). */
  const touche = useRef(false);
  const [edition, setEdition] = useState(false);
  const [modaleAjout, setModaleAjout] = useState(false);
  const [enregistrement, setEnregistrement] = useState(false);

  const [period, setPeriod] = useState<PeriodState>({
    preset: '30d',
    period: presetToPeriod('30d'),
  });
  const [basis] = useState<Basis>('created_at');
  const [gran] = useState<Granularity>('day');

  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  /** Dernière lecture des chiffres manquée (les données déjà affichées, s'il y en a, sont gardées). */
  const [failed, setFailed] = useState(false);
  /** Le serveur a refusé une lecture (403) : ni panne, ni « Réessayer ». */
  const [refuse, setRefuse] = useState(false);
  /** Instant de la dernière lecture réussie. */
  const [actualiseA, setActualiseA] = useState<Date | null>(null);
  /** Numéro de la dernière lecture lancée : une réponse plus ancienne est ignorée. */
  const seqRef = useRef(0);

  const filter = useMemo<AnalyticsFilter>(
    () => ({
      dateFrom: period.period.from,
      dateTo: period.period.to,
      granularity: gran,
      basis,
    }),
    [period, gran, basis],
  );

  // --- Agencement ----------------------------------------------------------
  const chargerAgencement = useCallback(async () => {
    setAgencementEchec(false);
    try {
      setAgencement(await fetchAgencement());
    } catch (e) {
      if (estRefus(e)) setRefuse(true);
      // L'échec se dit dans l'écran (LoadFailure, avec « Réessayer ») : pas de message flottant en plus.
      setAgencementEchec(true);
    }
  }, []);

  useEffect(() => {
    void chargerAgencement();
  }, [chargerAgencement]);

  const widgetsAffiches = brouillon ?? agencement?.widgets ?? [];
  // Ces widgets sont des cartes qui portent déjà leur titre : hors édition, le cadre de la
  // grille ne le répète pas (un seul intitulé par widget).
  const AVEC_TITRE_PROPRE = ['type', 'dossier', 'plan', 'evolution'];
  const widgetsRendus = edition
    ? widgetsAffiches
    : resserrerChiffresCles(widgetsAffiches).map((w) =>
        AVEC_TITRE_PROPRE.includes(w.id) ? { ...w, titre: '' } : w,
      );

  // --- Données -------------------------------------------------------------
  const charger = useCallback(async () => {
    const seq = ++seqRef.current;
    setLoading(true);
    try {
      const resultat = await fetchOverview(filter);
      if (seq !== seqRef.current) return;
      setData(resultat);
      setFailed(false);
      setActualiseA(new Date());
    } catch (e) {
      if (seq !== seqRef.current) return;
      if (estRefus(e)) setRefuse(true);
      // L'échec se dit dans l'écran (tuiles « Non chargé », cartes, bandeau) : pas de message flottant.
      setFailed(true);
    } finally {
      if (seq === seqRef.current) setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    void charger();
  }, [charger]);

  // --- Édition -------------------------------------------------------------
  const entrerEdition = () => {
    setBrouillon(agencement?.widgets ?? []);
    setReference(agencement?.widgets ?? []);
    touche.current = false;
    setEdition(true);
  };

  const annulerEdition = () => {
    setBrouillon(null);
    setReference(null);
    setEdition(false);
  };

  const marquerTouche = useCallback(() => {
    touche.current = true;
  }, []);

  /** Positions renvoyées par la grille — fusionnées dans le brouillon sans perdre les métadonnées. */
  const majPositions = useCallback((placements: WidgetPlacement[]) => {
    setBrouillon((actuel) => (actuel ? fusionnerPositions(actuel, placements) : actuel));
    // Avant tout geste, la grille ne fait que remettre l'agencement en forme : la référence suit.
    if (!touche.current) {
      setReference((actuel) => (actuel ? fusionnerPositions(actuel, placements) : actuel));
    }
  }, []);

  const retirerWidget = (id: string) => {
    marquerTouche();
    setBrouillon((actuel) => (actuel ? actuel.filter((w) => w.id !== id) : actuel));
  };

  /** Alternative clavier à la poignée : échange la place de lecture avec le voisin. */
  const deplacer = (id: string, sens: SensDeplacement) => {
    marquerTouche();
    setBrouillon((actuel) => (actuel ? deplacerWidget(actuel, id, sens) : actuel));
  };

  /** Ouvre la modale d'ajout ; hors édition, entre d'abord en édition (l'ajout va au brouillon). */
  const ouvrirAjout = () => {
    if (!edition) entrerEdition();
    setModaleAjout(true);
  };

  const ajouterWidget = (def: WidgetDefinition) => {
    marquerTouche();
    setBrouillon((actuel) => {
      const liste = actuel ?? [];
      if (liste.some((w) => w.id === def.id)) return liste;
      // Placé sous l'existant : insérer au milieu bousculerait une mise en page choisie.
      const y = liste.reduce((max, w) => Math.max(max, w.y + w.h), 0);
      return [...liste, { ...def, x: 0, y, w: def.w, h: def.h }];
    });
  };

  const enregistrer = async () => {
    if (!brouillon) return;
    setEnregistrement(true);
    try {
      // Le serveur renvoie l'agencement re-filtré : on adopte SA version, pas la nôtre.
      const a = await saveAgencement(
        brouillon.map((w) => ({ id: w.id, x: w.x, y: w.y, w: w.w, h: w.h })),
      );
      setAgencement(a);
      setBrouillon(null);
      setReference(null);
      setEdition(false);
      notify.success(t('Tableau de bord enregistré'));
    } catch (e) {
      notify.error(e, t('Le tableau de bord n’a pas pu être enregistré.'));
    } finally {
      setEnregistrement(false);
    }
  };

  /** Appelée par la confirmation : une erreur y est relancée, la modale la dit et reste ouverte. */
  const reinitialiser = async () => {
    setEnregistrement(true);
    try {
      const a = await resetAgencement();
      setAgencement(a);
      setBrouillon(null);
      setReference(null);
      setEdition(false);
      notify.success(t('Agencement par défaut rétabli'));
    } finally {
      setEnregistrement(false);
    }
  };

  const demanderReinitialisation = () =>
    confirm({
      title: t('Rétablir l’agencement par défaut ?'),
      content: t(
        'Votre agencement personnalisé sera remplacé par celui livré avec l’application, et vous suivrez ses évolutions futures. Cette action ne peut pas être annulée.',
      ),
      kind: 'confirm',
      okText: t('Réinitialiser'),
      onOk: reinitialiser,
    });

  // Brouillon non nul ET différent de la référence (l'agencement enregistré, tel que la grille
  // l'affiche) : sinon rien à perdre.
  const dirty =
    brouillon !== null &&
    !agencementsIdentiques(brouillon, reference ?? agencement?.widgets ?? []);
  useLeaveGuard(
    dirty,
    () =>
      ask({
        title: t('Quitter sans enregistrer ?'),
        content: t('Les modifications de l’agencement ne seront pas conservées.'),
        okText: t('Quitter'),
      }),
    (href) => router.push(href),
  );

  /** Sous « Aucun widget affiché » : de quoi repartir sans chercher dans l'en-tête. */
  const videAction = (
    <Space wrap>
      <Button onClick={ouvrirAjout}>{t('Ajouter un widget')}</Button>
      {!edition && (
        <Button onClick={demanderReinitialisation} loading={enregistrement}>
          {t('Rétablir l’agencement par défaut')}
        </Button>
      )}
    </Space>
  );

  const ctx: ContexteWidget = { data, loading, failed: failed && data === null, onRetry: () => void charger() };

  // Les bornes sont celles que le serveur a réellement appliquées aux chiffres affichés.
  const lignePeriode = libellePeriode(
    data?.period.from ?? period.period.from,
    data?.period.to ?? period.period.to,
    actualiseA,
    lang,
  );

  if (refuse) {
    return (
      <div>
        <PageHeader title={t('Tableaux de bord')} />
        <AccessDenied />
      </div>
    );
  }

  return (
    <div className="dash-readable" style={{ width: '100%' }}>
      <PageHeader
        title={t('Tableaux de bord')}
        actions={
          <Space wrap>
            {!edition && <PeriodFilter value={period} onChange={setPeriod} />}
            {edition ? (
              <>
                <Button onClick={ouvrirAjout}>{t('Ajouter un widget')}</Button>
                <Button onClick={annulerEdition}>{t('Annuler')}</Button>
                <Button type="primary" onClick={enregistrer} loading={enregistrement}>
                  {t('Enregistrer')}
                </Button>
              </>
            ) : (
              <Button onClick={entrerEdition} disabled={!agencement}>
                {t('Personnaliser')}
              </Button>
            )}
          </Space>
        }
      />

      {!edition && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '8px 16px',
            marginBottom: 16,
          }}
        >
          {lignePeriode && (
            <Typography.Text aria-live="polite" style={{ fontSize: fontSize.base }}>
              {lignePeriode}
            </Typography.Text>
          )}
          <Button
            icon={<icons.refresh {...iconDefaults} size={16} />}
            loading={loading}
            onClick={() => void charger()}
          >
            {t('Actualiser')}
          </Button>
        </div>
      )}

      {failed && data !== null && <LoadFailure variant="inline" onRetry={charger} />}

      {/* Bandeau d'accueil : hors grille, comme dans Docu-Courriers. Il ne porte pas de donnée
          analysable et servirait mal de widget — le masquer en édition rend la grille au premier
          plan, qui est ce qu'on manipule à ce moment-là. */}
      {!edition && (
        <HeroBanner
          title={t('Bienvenue sur Docu-Archives')}
          actions={
            <>
              <LinkButton
                type="primary"
                href="/acquisition"
                icon={<icons.acquisition {...iconDefaults} size={16} />}
              >
                {t('Démarrer une acquisition')}
              </LinkButton>
              <LinkButton
                href="/search"
                icon={<icons.search {...iconDefaults} size={16} />}
              >
                {t('Rechercher un document')}
              </LinkButton>
            </>
          }
        />
      )}

      {edition && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px 24px',
            marginBottom: 12,
          }}
        >
          <Typography.Paragraph style={{ fontSize: fontSize.base, margin: 0, minWidth: 0 }}>
            {t('Glissez l’en-tête d’un widget pour le déplacer, son coin inférieur droit pour le redimensionner. Au clavier, utilisez les boutons « Monter » et « Descendre » de chaque widget.')}
          </Typography.Paragraph>
          <Tooltip title={t('Rétablir l’agencement livré et suivre ses évolutions futures')}>
            <Button onClick={demanderReinitialisation} loading={enregistrement}>
              {t('Réinitialiser')}
            </Button>
          </Tooltip>
        </div>
      )}

      {agencement === null ? (
        agencementEchec ? (
          <LoadFailure
            title={t('L’agencement du tableau de bord n’a pas pu être chargé.')}
            onRetry={chargerAgencement}
          />
        ) : (
          <DashboardSkeleton />
        )
      ) : (
        <GrilleWidgets
          widgets={widgetsRendus}
          ctx={ctx}
          edition={edition}
          onLayoutChange={majPositions}
          onInteraction={marquerTouche}
          onRetirer={retirerWidget}
          onDeplacer={deplacer}
          videAction={videAction}
          rendre={rendreWidget}
          connu={widgetConnu}
        />
      )}

      <ModaleAjoutWidget
        ouvert={modaleAjout}
        disponibles={agencement?.disponibles ?? []}
        dejaPlaces={widgetsAffiches.map((w) => w.id)}
        onAjouter={ajouterWidget}
        onFermer={() => setModaleAjout(false)}
      />
    </div>
  );
}
