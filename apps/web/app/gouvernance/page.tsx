'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Button, Card, Select, Tag } from 'antd';
import {
  GOVERNANCE_KINDS,
  GOVERNANCE_STATUSES,
  GovernanceKind,
  type GovernanceDashboard,
  type GovernanceProposalPage,
  type GovernanceProposalView,
} from '@archivage/types';
import { PageHeader } from '../components/PageHeader';
import { EmptyState } from '../components/EmptyState';
import { InfoTooltip } from '../components/InfoTooltip';
import { LoadFailure } from '../components/LoadFailure';
import { useConfirm, useNotify } from '../components/feedback';
import { TableSkeleton } from '../components/skeletons';
import { useT } from '../i18n/LocaleProvider';
import type { TFunction } from '../i18n/types';
import { getMe } from '../lib/auth';
import { icons, iconDefaults } from '../theme/icons';
import { GovernanceApiError, errorMessage, governanceApi } from './gouvernance-api';
import { buildProposalsSearch, parseProposalsUrl, type StatusFilter } from './proposals-url';
import { AnalyzeModal } from './_components/AnalyzeModal';
import { ForbiddenState } from './_components/ForbiddenState';
import { LoweringConfirmModal } from './_components/LoweringConfirmModal';
import { ProposalDrawer } from './_components/ProposalDrawer';
import { ProposalsTable } from './_components/ProposalsTable';
import { docName, kindLabel, statusLabel } from './_components/labels';
import { SummaryCards } from './_components/SummaryCards';
import './gouvernance.css';

/** Seuils de confiance proposés (valeurs envoyées à l'API : ne changent pas d'une langue à l'autre). */
function confidenceOptions(t: TFunction) {
  return [
    { value: 0, label: t('Toutes') },
    { value: 0.5, label: t('50 % et plus') },
    { value: 0.7, label: t('70 % et plus') },
    { value: 0.9, label: t('90 % et plus') },
  ];
}

const toError = (e: unknown) => (e instanceof GovernanceApiError ? e : new GovernanceApiError('generic'));

/** « dup:123 » -> « original n° 123 » (affichage du filtre de groupe). */
function groupLabel(groupKey: string, t: TFunction): string {
  const m = /^dup:(\d+)$/.exec(groupKey);
  return m ? t('Groupe de doublons (original n° {id})', { id: m[1]! }) : t('Groupe de doublons');
}

/**
 * Docu-GED lot 5 : gouvernance des documents (doublons, données personnelles, sensibilité).
 *
 * Les propositions viennent de règles et, si elle est active, de l'IA : l'humain décide, et
 * aucun document n'est jamais supprimé automatiquement. Les droits sont appliqués par l'API
 * (403 = accès refusé). Tout texte reçu (extraits, libellés) est rendu comme texte brut.
 */
export default function GouvernancePage() {
  const { t, tn } = useT();
  const notify = useNotify();
  const { confirm } = useConfirm();
  const router = useRouter();
  const pathname = usePathname();

  const [kind, setKind] = useState<GovernanceKind | undefined>();
  const [status, setStatus] = useState<StatusFilter>(0);
  const [minConfidence, setMinConfidence] = useState(0);
  const [groupKey, setGroupKey] = useState<string | undefined>();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const [dashboard, setDashboard] = useState<GovernanceDashboard | null>(null);
  const [dashboardFailed, setDashboardFailed] = useState(false);
  // Les filtres de l'URL sont lus une fois au montage ; la liste ne se charge qu'ensuite.
  const [ready, setReady] = useState(false);
  const [data, setData] = useState<GovernanceProposalPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);

  const [opened, setOpened] = useState<GovernanceProposalView | null>(null);
  const [loweringTarget, setLoweringTarget] = useState<GovernanceProposalView | null>(null);
  const [busy, setBusy] = useState<{ id: string; action: 'validate' | 'reject' } | null>(null);
  const busyId = busy?.id ?? null;
  const [analyzeOpen, setAnalyzeOpen] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  const listSeq = useRef(0);

  const loadDashboard = useCallback(async () => {
    try {
      setDashboard(await governanceApi.dashboard());
      setDashboardFailed(false);
    } catch (e) {
      if (toError(e).kind === 'forbidden') setForbidden(true);
      // Autre erreur : on s'en souvient pour le dire (échec compact avec « Réessayer »), jamais un squelette sans fin.
      else setDashboardFailed(true);
    }
  }, []);

  const loadList = useCallback(async () => {
    const seq = ++listSeq.current;
    setLoading(true);
    try {
      const res = await governanceApi.list({
        kind,
        status: status === 'all' ? undefined : status,
        groupKey,
        minConfidence: minConfidence > 0 ? minConfidence : undefined,
        page,
        pageSize,
      });
      if (seq !== listSeq.current) return;
      setData(res);
      setLoadError(null);
    } catch (e) {
      if (seq !== listSeq.current) return;
      const err = toError(e);
      if (err.kind === 'forbidden') setForbidden(true);
      else setLoadError(errorMessage(err, 'load', t));
    } finally {
      if (seq === listSeq.current) setLoading(false);
    }
  }, [kind, status, groupKey, minConfidence, page, pageSize, t]);

  useEffect(() => {
    if (ready) void loadList();
  }, [ready, loadList]);

  // Filtres et page : lus dans l'URL au montage (retour d'une fiche de document)…
  useEffect(() => {
    const s = parseProposalsUrl(window.location.search);
    setKind(s.kind);
    setStatus(s.status);
    setMinConfidence(s.minConfidence);
    setGroupKey(s.groupKey);
    setPage(s.page);
    setReady(true);
  }, []);

  // … et réécrits à chaque changement, sans défilement ni nouvelle entrée d'historique.
  useEffect(() => {
    if (!ready) return;
    const current = window.location.search.slice(1);
    const next = buildProposalsSearch(current, { kind, status, minConfidence, groupKey, page });
    if (next !== current) router.replace(next ? `${pathname}?${next}` : pathname, { scroll: false });
  }, [ready, kind, status, minConfidence, groupKey, page, router, pathname]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  // Le profil sert uniquement à proposer « Analyser tout le fonds » aux administrateurs ;
  // l'API reste seule juge (refus en cas de droit insuffisant).
  useEffect(() => {
    getMe()
      .then((me) => setIsAdmin(me.isAdmin === true))
      .catch(() => setIsAdmin(false));
  }, []);

  const refresh = useCallback(
    () => Promise.all([loadList(), loadDashboard()]).then(() => undefined),
    [loadList, loadDashboard],
  );

  const review = useCallback(
    async (view: GovernanceProposalView, action: 'validate' | 'reject', confirmLowering = false) => {
      const name = `« ${docName(view.documentId, view.documentLabel, t)} »`;
      setBusy({ id: view.id, action });
      try {
        if (action === 'reject') {
          await governanceApi.reject(view.id);
          notify.success(t('Proposition rejetée pour {name}. Le document n’est pas modifié.', { name }));
        } else {
          await governanceApi.validate(view.id, confirmLowering);
          if (view.kind === GovernanceKind.Sensibilite) notify.success(t('Niveau de confidentialité appliqué à {name}.', { name }));
          else if (view.kind === GovernanceKind.DonneesPersonnelles) notify.success(t('Prise d’acte enregistrée pour {name}.', { name }));
          else notify.success(t('Doublon {name} archivé. Archivage logique : le document n’est pas supprimé.', { name }));
        }
        setOpened(null);
        setLoweringTarget(null);
        refresh();
      } catch (e) {
        const err = toError(e);
        if (err.kind === 'lowering_required') {
          // L'API exige une confirmation explicite : on la demande, on ne l'envoie jamais d'office.
          setLoweringTarget(view);
        } else if (err.kind === 'conflict' || err.kind === 'not_found') {
          notify.warning(errorMessage(err, 'review', t));
          setOpened(null);
          setLoweringTarget(null);
          refresh();
        } else {
          notify.error(errorMessage(err, 'review', t), t('La décision n’a pas pu être enregistrée.'));
        }
      } finally {
        setBusy(null);
      }
    },
    [notify, refresh, t],
  );

  const onValidate = (v: GovernanceProposalView) => void review(v, 'validate');
  // Un rejet ne peut pas être défait depuis l'écran (une proposition rejetée n'offre plus d'action) :
  // il est confirmé, contrairement à la validation qui a déjà sa propre confirmation.
  const onReject = (v: GovernanceProposalView) =>
    confirm({
      title: t('Rejeter cette proposition ?'),
      content: t(
        'Le document « {name} » n’est pas modifié. Une proposition rejetée ne peut pas être rétablie depuis cet écran.',
        { name: docName(v.documentId, v.documentLabel, t) },
      ),
      okText: t('Rejeter'),
      onOk: () => review(v, 'reject'),
    });

  const toggleKind = (k: GovernanceKind) => {
    setKind((cur) => (cur === k ? undefined : k));
    setPage(1);
  };

  const filtered = kind !== undefined || status !== 0 || minConfidence > 0 || groupKey !== undefined;
  const resetFilters = () => {
    setKind(undefined);
    setStatus(0);
    setMinConfidence(0);
    setGroupKey(undefined);
    setPage(1);
  };

  const Analyze = icons.search;
  const Refresh = icons.refresh;

  const actions = forbidden ? undefined : (
    <>
      <Button icon={<Refresh size={iconDefaults.size} />} onClick={refresh}>
        {t('Actualiser')}
      </Button>
      <Button type="primary" icon={<Analyze size={iconDefaults.size} />} onClick={() => setAnalyzeOpen(true)}>
        {t('Analyser un document')}
      </Button>
    </>
  );

  return (
    <div>
      <PageHeader title={t('Gouvernance')} actions={actions} />

      {forbidden ? (
        <ForbiddenState />
      ) : (
        <>
          <div className="gov-infos">
            {dashboard && dashboard.aiEnabled === false && (
              <p className="gov-info">
                {t('IA désactivée : seules les détections par règles sont actives.')}{' '}
                <InfoTooltip
                  title={dashboard.aiMessage ?? t('IA désactivée : seules les détections par règles sont actives.')}
                >
                  <span className="gov-info-more">{t('Précisions')}</span>
                </InfoTooltip>
              </p>
            )}
            <p className="gov-info">
              {t('Les noms de personnes ne sont repérés que par un modèle installé sur place.')}{' '}
              <InfoTooltip
                title={t(
                  'Les noms de personnes ne sont repérés que par un modèle installé sur place (modèle local). Si l’IA est utilisée en ligne (mode cloud), cette détection est désactivée : aucun nom n’est envoyé hors de l’installation. Les motifs (e-mail, téléphone, IBAN, etc.) restent détectés par des règles.',
                )}
              >
                <span className="gov-info-more">{t('Précisions')}</span>
              </InfoTooltip>
            </p>
          </div>

          <SummaryCards
            dashboard={dashboard}
            failed={dashboardFailed}
            onRetry={loadDashboard}
            activeKind={kind}
            onToggleKind={toggleKind}
          />

          <Card title={t('Propositions')} className="da-flush-card" styles={{ body: { padding: 0 } }}>
            <p className="gov-note">
              {t('Ces propositions viennent de règles et, si elle est active, de l’IA. Vous décidez de chacune : aucun document n’est jamais supprimé automatiquement.')}
            </p>

            <div className="gov-filters" role="group" aria-label={t('Filtres de la liste')}>
              <div className="gov-filter">
                <label htmlFor="gov-f-kind">{t('Nature')}</label>
                <Select<GovernanceKind | 'all'>
                  id="gov-f-kind"
                  value={kind ?? 'all'}
                  onChange={(v) => {
                    setKind(v === 'all' ? undefined : v);
                    setPage(1);
                  }}
                  options={[
                    { value: 'all', label: t('Toutes les natures') },
                    ...GOVERNANCE_KINDS.map((k) => ({ value: k, label: kindLabel(k, t) })),
                  ]}
                />
              </div>
              <div className="gov-filter">
                <label htmlFor="gov-f-status">{t('Statut')}</label>
                <Select<StatusFilter>
                  id="gov-f-status"
                  value={status}
                  onChange={(v) => {
                    setStatus(v);
                    setPage(1);
                  }}
                  options={[
                    { value: 'all', label: t('Tous les statuts') },
                    ...GOVERNANCE_STATUSES.map((s) => ({ value: s, label: statusLabel(s, t) })),
                  ]}
                />
              </div>
              <div className="gov-filter">
                <label htmlFor="gov-f-conf">{t('Confiance minimale')}</label>
                <Select<number>
                  id="gov-f-conf"
                  value={minConfidence}
                  onChange={(v) => {
                    setMinConfidence(v);
                    setPage(1);
                  }}
                  options={confidenceOptions(t)}
                />
              </div>
              {groupKey && (
                <Tag
                  closable
                  onClose={() => {
                    setGroupKey(undefined);
                    setPage(1);
                  }}
                  closeIcon={<span aria-label={t('Retirer le filtre de groupe')}>×</span>}
                >
                  {groupLabel(groupKey, t)}
                </Tag>
              )}
              {filtered && <Button onClick={resetFilters}>{t('Réinitialiser les filtres')}</Button>}
            </div>

            {/* Résultat annoncé aux lecteurs d'écran (la liste, elle, n'est plus dans une région vivante : elle est bord à bord). */}
            <p className="da-sr-only" role="status">
              {data && !loading ? tn(data.total, '{count} proposition', '{count} propositions') : ''}
            </p>
            {loading && !data ? (
              <TableSkeleton rows={5} columns={7} />
            ) : loadError && !data ? (
              <LoadFailure title={loadError} onRetry={refresh} />
            ) : data && data.total === 0 && !loading ? (
                <EmptyState
                  icon="validated"
                  title={
                    filtered
                      ? t('Aucune proposition ne correspond à ces filtres.')
                      : t('Aucune proposition en attente. Lancez une analyse pour en générer.')
                  }
                  action={
                    filtered ? (
                      <Button onClick={resetFilters}>{t('Réinitialiser les filtres')}</Button>
                    ) : (
                      <Button onClick={() => setAnalyzeOpen(true)}>{t('Analyser un document')}</Button>
                    )
                  }
                />
              ) : (
                data && (
                  <>
                    {loadError && <LoadFailure variant="inline" title={loadError} onRetry={refresh} />}
                    <ProposalsTable
                      data={data}
                      loading={loading}
                      busyId={busyId}
                      busyAction={busy?.action ?? null}
                      onPage={(p, s) => {
                        setPage(s !== pageSize ? 1 : p);
                        setPageSize(s);
                      }}
                      onOpen={setOpened}
                      onValidate={onValidate}
                      onReject={onReject}
                      onAskLowering={setLoweringTarget}
                      onGroup={(g) => {
                        setGroupKey(g);
                        setPage(1);
                      }}
                    />
                  </>
                )
              )}
          </Card>

          <ProposalDrawer
            proposal={opened}
            busy={opened !== null && busyId === opened.id}
            busyAction={busy?.action ?? null}
            onClose={() => setOpened(null)}
            onValidate={onValidate}
            onReject={onReject}
            onAskLowering={setLoweringTarget}
          />

          <LoweringConfirmModal
            proposal={loweringTarget}
            busy={loweringTarget !== null && busyId === loweringTarget.id}
            onCancel={() => setLoweringTarget(null)}
            onConfirm={(v) => void review(v, 'validate', true)}
          />

          <AnalyzeModal
            open={analyzeOpen}
            isAdmin={isAdmin}
            onClose={() => setAnalyzeOpen(false)}
            onQueued={refresh}
          />
        </>
      )}
    </div>
  );
}
