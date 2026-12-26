'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { Alert, Button, Card, Skeleton, Space, Tooltip } from 'antd';
import { PageHeader } from '../../components/PageHeader';
import { LinkButton } from '../../components/LinkButton';
import { HeroBanner } from '../../components/HeroBanner';
import { DashboardSkeleton } from '../../components/skeletons';
import { LoadFailure } from '../../components/LoadFailure';
import { AccessDenied } from '../../components/AccessDenied';
import { useConfirm, useNotify } from '../../components/feedback';
import { ApiError } from '../../lib/api';
import { useT } from '../../i18n/LocaleProvider';
import { icons, iconDefaults } from '../../theme/icons';
import {
  PeriodFilter,
  presetToPeriod,
  type PeriodState,
} from '../../dashboards/components/PeriodFilter';
import { MentionPerimetre } from './components/ZoneFiles';
import { ModaleAjoutWidget } from '../../components/dashboard/ModaleAjoutWidget';
import {
  rendreWidget,
  widgetConnu,
  type ContexteWidget,
  type DonneesWidgets,
} from './components/widget-registry';
import {
  fetchAgencement,
  fetchAlertes,
  fetchCharge,
  fetchDelais,
  fetchFiles,
  fetchFlux,
  fetchHygiene,
  fetchRepartition,
  fetchRetards,
  fetchSynthese,
  resetAgencement,
  saveAgencement,
  type AgencementResponse,
  type DashboardFilter,
  type Granularity,
  type MailScope,
  type RepartitionDimension,
  type WidgetDataKey,
  type WidgetDefinition,
  type WidgetPlacement,
  type WidgetResolu,
} from './lib/api';

// react-grid-layout mesure le DOM au montage : jamais de rendu serveur.
const GrilleWidgets = dynamic(
  () => import('../../components/dashboard/GrilleWidgets').then((m) => m.GrilleWidgets),
  { ssr: false, loading: () => <Skeleton active paragraph={{ rows: 8 }} /> },
) as typeof import('../../components/dashboard/GrilleWidgets').GrilleWidgets;

const DONNEES_VIDES: DonneesWidgets = {
  alertes: null,
  files: null,
  synthese: null,
  flux: null,
  repartition: null,
  retards: null,
  delais: null,
  charge: null,
  hygiene: null,
};

/**
 * Tableau de bord Docu-Courriers — **personnalisable par utilisateur**.
 *
 * L'écran ne décide plus de ce qu'il affiche : il rend l'agencement que le serveur lui renvoie,
 * déjà filtré par les permissions. Trois conséquences :
 *
 *  1. **Seules les données des widgets placés sont chargées** (`dataKeys`) : retirer un widget
 *     supprime aussi sa requête, au lieu d'appeler les neuf endpoints en toutes circonstances.
 *  2. **Le périmètre reste au serveur.** L'écran n'ajoute aucune règle d'accès de son côté.
 *  3. **Le mode édition est explicite** : hors de lui, la grille est figée, pour qu'un glissement
 *     accidentel ne modifie pas une mise en page qu'on croit stable.
 */
export default function TableauDeBordCourriersPage() {
  const { t } = useT();
  const notify = useNotify();
  const { confirm } = useConfirm();

  const [agencement, setAgencement] = useState<AgencementResponse | null>(null);
  /** La lecture de l'agencement a échoué : on le dit (avec « Réessayer ») au lieu d'un squelette sans fin. */
  const [agencementEchec, setAgencementEchec] = useState(false);
  /** Refus d'accès (403) sur une lecture : dit comme tel, sans « Réessayer » ni actions. */
  const [accesRefuse, setAccesRefuse] = useState(false);
  /** Copie de travail du mode édition — le serveur n'est touché qu'à l'enregistrement. */
  const [brouillon, setBrouillon] = useState<WidgetResolu[] | null>(null);
  const [edition, setEdition] = useState(false);
  const [modaleAjout, setModaleAjout] = useState(false);
  const [enregistrement, setEnregistrement] = useState(false);

  const [period, setPeriod] = useState<PeriodState>({
    preset: '30d',
    period: presetToPeriod('30d'),
  });
  const [granularity, setGranularity] = useState<Granularity>('day');
  const [dimension, setDimension] = useState<RepartitionDimension>('type');

  const [donnees, setDonnees] = useState<DonneesWidgets>(DONNEES_VIDES);
  const [chargement, setChargement] = useState(true);
  /** Échec de lecture PAR jeu de données : un widget en échec n'empêche pas les autres de s'afficher. */
  const [echecs, setEchecs] = useState<Partial<Record<WidgetDataKey, boolean>>>({});

  // Les widgets de STOCK ne reçoivent pas de bornes de période : les envoyer laisserait croire
  // qu'elles s'y appliquent.
  const filtreStock = useMemo<DashboardFilter>(() => ({}), []);
  const filtrePeriode = useMemo<DashboardFilter>(
    () => ({ dateFrom: period.period.from, dateTo: period.period.to }),
    [period],
  );

  // --- Agencement ----------------------------------------------------------
  const chargerAgencement = useCallback(async () => {
    try {
      setAgencement(await fetchAgencement());
      setAgencementEchec(false);
      setAccesRefuse(false);
    } catch (e) {
      setAgencementEchec(true);
      setAccesRefuse(e instanceof ApiError && e.status === 403);
      setChargement(false);
    }
  }, []);

  useEffect(() => {
    void chargerAgencement();
  }, [chargerAgencement]);

  const widgetsAffiches = brouillon ?? agencement?.widgets ?? [];
  const dataKeys = useMemo<WidgetDataKey[]>(
    () => [...new Set(widgetsAffiches.map((w) => w.dataKey))],
    [widgetsAffiches],
  );
  // Chaîne stable : évite de relancer le chargement à chaque déplacement de widget.
  const cleDonnees = useMemo(() => [...dataKeys].sort().join(','), [dataKeys]);

  // --- Données -------------------------------------------------------------
  const chargerDonnees = useCallback(async () => {
    const requises = cleDonnees ? (cleDonnees.split(',') as WidgetDataKey[]) : [];
    if (requises.length === 0) {
      setDonnees(DONNEES_VIDES);
      setEchecs({});
      setChargement(false);
      return;
    }

    setChargement(true);
    const lecteurs: Record<WidgetDataKey, () => Promise<unknown>> = {
      alertes: () => fetchAlertes(filtreStock),
      files: () => fetchFiles(filtreStock),
      synthese: () => fetchSynthese(filtrePeriode),
      flux: () => fetchFlux({ ...filtrePeriode, granularity }),
      repartition: () => fetchRepartition({ ...filtrePeriode, dimension }),
      retards: () => fetchRetards(filtreStock),
      delais: () => fetchDelais(filtrePeriode),
      // 403 attendu hors périmètre global : absorbé (pas d'échec affiché) ; toute autre erreur en est un.
      charge: () =>
        fetchCharge(filtrePeriode).catch((e: unknown) => {
          if (e instanceof ApiError && e.status === 403) return null;
          throw e;
        }),
      hygiene: () => fetchHygiene(filtreStock),
    };
    try {
      // Une lecture par jeu de données : une seule en échec ne vide pas les autres.
      const resultats = await Promise.allSettled(requises.map((k) => lecteurs[k]()));
      const valeurs: Record<string, unknown> = {};
      const manques: Partial<Record<WidgetDataKey, boolean>> = {};
      resultats.forEach((r, i) => {
        const cle = requises[i];
        if (!cle) return;
        if (r.status === 'fulfilled') valeurs[cle] = r.value;
        else {
          manques[cle] = true;
          // Droit retiré en cours de session (le 403 attendu de `charge` est absorbé plus haut).
          if (r.reason instanceof ApiError && r.reason.status === 403) setAccesRefuse(true);
        }
      });
      setDonnees({ ...DONNEES_VIDES, ...valeurs } as DonneesWidgets);
      setEchecs(manques);
    } finally {
      setChargement(false);
    }
  }, [cleDonnees, filtreStock, filtrePeriode, granularity, dimension]);

  const agencementCharge = agencement !== null;
  useEffect(() => {
    if (agencementCharge) void chargerDonnees();
  }, [agencementCharge, chargerDonnees]);

  // --- Édition -------------------------------------------------------------
  const entrerEdition = () => {
    setBrouillon(agencement?.widgets ?? []);
    setEdition(true);
  };

  const annulerEdition = () => {
    setBrouillon(null);
    setEdition(false);
  };

  /** Positions renvoyées par la grille — fusionnées dans le brouillon sans perdre les métadonnées. */
  const majPositions = useCallback((placements: WidgetPlacement[]) => {
    setBrouillon((actuel) => {
      if (!actuel) return actuel;
      const parId = new Map(placements.map((p) => [p.id, p]));
      let change = false;
      const suivant = actuel.map((w) => {
        const p = parId.get(w.id);
        if (!p) return w;
        if (p.x === w.x && p.y === w.y && p.w === w.w && p.h === w.h) return w;
        change = true;
        return { ...w, x: p.x, y: p.y, w: p.w, h: p.h };
      });
      // Sans ce garde-fou, react-grid-layout et React se relanceraient mutuellement en boucle.
      return change ? suivant : actuel;
    });
  }, []);

  const retirerWidget = (id: string) =>
    setBrouillon((actuel) => (actuel ? actuel.filter((w) => w.id !== id) : actuel));

  const ajouterWidget = (def: WidgetDefinition) => {
    setBrouillon((actuel) => {
      const liste = actuel ?? [];
      if (liste.some((w) => w.id === def.id)) return liste;
      // Placé sous l'existant : insérer au milieu bousculerait une mise en page choisie.
      const y = liste.reduce((max, w) => Math.max(max, w.y + w.h), 0);
      return [...liste, { ...def, x: 0, y, w: def.w, h: def.h }];
    });
    setModaleAjout(false);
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
      setEdition(false);
      notify.success(t('Tableau de bord enregistré'));
    } catch (e) {
      notify.error(e, t('Enregistrement impossible.'));
    } finally {
      setEnregistrement(false);
    }
  };

  const reinitialiser = async () => {
    // Pas de try/catch : si la réinitialisation échoue, la confirmation reste ouverte et dit l'erreur.
    setEnregistrement(true);
    try {
      const a = await resetAgencement();
      setAgencement(a);
      setBrouillon(null);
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
        'Les changements non enregistrés et l’agencement enregistré seront remplacés par l’agencement par défaut.',
      ),
      kind: 'confirm',
      okText: t('Réinitialiser'),
      onOk: reinitialiser,
    });

  const premierChargement = useRef(true);
  if (agencement) premierChargement.current = false;

  const scope: MailScope = agencement?.scope ?? 'all';

  const ctx: ContexteWidget = {
    donnees,
    loading: chargement,
    scope,
    granularity,
    onGranularityChange: setGranularity,
    dimension,
    onDimensionChange: setDimension,
    echecs,
    reessayer: chargerDonnees,
  };

  // Refus d'accès : ce n'est pas une panne, ni bandeau, ni actions, ni « Réessayer ».
  if (accesRefuse) {
    return (
      <div className="dash-readable" style={{ width: '100%' }}>
        <PageHeader title={t('Tableau de bord courrier')} />
        <Card>
          <AccessDenied />
        </Card>
      </div>
    );
  }

  return (
    <div className="dash-readable" style={{ width: '100%' }}>
      <PageHeader
        title={t('Tableau de bord courrier')}
        actions={
          <Space wrap>
            {!edition && <PeriodFilter value={period} onChange={setPeriod} />}
            {scope !== 'none' &&
              (edition ? (
                <>
                  <Button onClick={() => setModaleAjout(true)}>{t('Ajouter un widget')}</Button>
                  <Tooltip
                    title={t("Rétablir l'agencement livré et suivre ses évolutions futures")}
                  >
                    <Button onClick={demanderReinitialisation} loading={enregistrement}>
                      {t('Réinitialiser')}
                    </Button>
                  </Tooltip>
                  <Button onClick={annulerEdition}>{t('Annuler')}</Button>
                  <Button type="primary" onClick={enregistrer} loading={enregistrement}>
                    {t('Enregistrer')}
                  </Button>
                </>
              ) : (
                <Button onClick={entrerEdition} disabled={!agencement}>
                  {t('Personnaliser')}
                </Button>
              ))}
          </Space>
        }
      />

      {scope === 'none' ? (
        <Alert
          type="info"
          showIcon
          message={t('Aucun périmètre de suivi ne vous est accordé')}
          description={t(
            "Le tableau de bord reste vide tant qu'une permission de suivi (permanent ou sur vos imputations) n'a pas été attribuée à votre rôle.",
          )}
        />
      ) : (
        <>
          {!edition && (
            <HeroBanner
              title={t('Bienvenue sur Docu-Courriers')}
              actions={
                <>
                  <LinkButton
                    type="primary"
                    href="/courriers/enregistrement"
                    icon={<icons.add {...iconDefaults} size={16} />}
                  >
                    {t('Enregistrer un courrier')}
                  </LinkButton>
                  <LinkButton
                    href="/courriers/controle"
                    icon={<icons.mail {...iconDefaults} size={16} />}
                  >
                    {t('Courriers arrivés')}
                  </LinkButton>
                  <LinkButton
                    href="/courriers/recherche"
                    icon={<icons.search {...iconDefaults} size={16} />}
                  >
                    {t('Rechercher un courrier')}
                  </LinkButton>
                </>
              }
            />
          )}

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
              marginBottom: 12,
            }}
          >
            <MentionPerimetre scope={scope} />
            {edition && (
              <Alert
                type="info"
                showIcon
                banner
                style={{ padding: '2px 8px' }}
                message={t(
                  "Glissez l'en-tête d'un widget pour le déplacer, son coin inférieur droit pour le redimensionner.",
                )}
              />
            )}
          </div>

          {premierChargement.current && !agencement ? (
            agencementEchec ? (
              <LoadFailure
                title={t('Le tableau de bord n’a pas pu être chargé')}
                onRetry={chargerAgencement}
              />
            ) : (
              <DashboardSkeleton />
            )
          ) : (
            <GrilleWidgets
              widgets={widgetsAffiches}
              ctx={ctx}
              edition={edition}
              onLayoutChange={majPositions}
              onRetirer={retirerWidget}
              rendre={rendreWidget}
              connu={widgetConnu}
            />
          )}
        </>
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
