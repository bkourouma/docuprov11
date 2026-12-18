'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button, Card, Input } from 'antd';
import type { WfDefinitionDto } from '@archivage/types';
import { PageHeader } from '../../components/PageHeader';
import { EmptyState } from '../../components/EmptyState';
import { LoadFailure } from '../../components/LoadFailure';
import { CardsSkeleton } from '../../components/skeletons';
import { useT } from '../../i18n/LocaleProvider';
import { WorkflowApiError, workflowErrorMessage, workflowsApi } from '../../lib/workflows-api';
import { useWorkflowAccess } from '../_lib/useWorkflowAccess';
import { AccessCheckFailed } from '../_components/AccessCheckFailed';
import { AccessDenied } from '../instances/_components/AccessDenied';
import { LaunchModal } from './_components/LaunchModal';
import '../workflows.css';
import '../instances/instances.css';

/** Docu-Flow : liste des workflows lançables et lancement manuel (réservé au menu « Lancer »). */
export default function LaunchPage() {
  const { t, locale } = useT();
  const { access, error: accessError, retry: retryAccess } = useWorkflowAccess();
  const [items, setItems] = useState<WfDefinitionDto[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<WfDefinitionDto | null>(null);

  const allowed = access && !accessError ? access.canLaunch : null;

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await workflowsApi.listLaunchable());
      setError(null);
    } catch (e) {
      if (e instanceof WorkflowApiError && e.forbidden) setForbidden(true);
      else setError(workflowErrorMessage(e, t));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (allowed) void load();
  }, [allowed, load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLocaleLowerCase(locale);
    if (!items) return [];
    if (!q) return items;
    return items.filter((d) => `${d.name} ${d.description ?? ''}`.toLocaleLowerCase(locale).includes(q));
  }, [items, search, locale]);

  if (access === null) {
    return (
      <div>
        <PageHeader title={t('Lancer un workflow')} />
        <CardsSkeleton count={3} />
      </div>
    );
  }
  if (accessError) {
    return (
      <div>
        <PageHeader title={t('Lancer un workflow')} />
        <AccessCheckFailed onRetry={retryAccess} />
      </div>
    );
  }
  if (!allowed || forbidden) {
    return (
      <div>
        <PageHeader title={t('Lancer un workflow')} />
        <AccessDenied message={t('Accès refusé. Votre rôle ne permet pas de lancer des workflows. Demandez l’accès à un administrateur.')} />
      </div>
    );
  }

  return (
    <div>
      <PageHeader title={t('Lancer un workflow')} />

      <div className="wf-toolbar">
        <div className="wf-field" style={{ minWidth: 260 }}>
          <label htmlFor="wfi-search">{t('Rechercher un workflow')}</label>
          <Input
            id="wfi-search"
            allowClear
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('Nom ou description')}
          />
        </div>
      </div>

      {loading && items === null ? (
        <CardsSkeleton count={3} />
      ) : error && items === null ? (
        <Card>
          <LoadFailure title={error} onRetry={() => load()} />
        </Card>
      ) : filtered.length === 0 ? (
        <Card className="da-flush-card" styles={{ body: { padding: 0 } }}>
          <EmptyState
            icon="send"
            title={
              search.trim()
                ? t('Aucun workflow ne correspond à cette recherche.')
                : t('Aucun workflow publié n’est disponible pour le moment.')
            }
            action={search.trim() ? <Button onClick={() => setSearch('')}>{t('Effacer la recherche')}</Button> : undefined}
          />
        </Card>
      ) : (
        <>
          {error && <LoadFailure variant="inline" title={error} onRetry={() => load()} />}
          <ul className="wfi-launch-grid" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {filtered.map((d) => (
              <li key={d.wfDefinitionId}>
                <article className="wf-card wfi-launch-card" aria-label={d.name}>
                  <span className="wfi-launch-name">{d.name}</span>
                  {d.description && <p className="wfi-launch-desc">{d.description}</p>}
                  <div className="wf-touch">
                    <Button
                      type={filtered.length === 1 ? 'primary' : 'default'}
                      onClick={() => setSelected(d)}
                      aria-label={t('Lancer le workflow {name}', { name: d.name })}
                    >
                      {t('Lancer')}
                    </Button>
                  </div>
                </article>
              </li>
            ))}
          </ul>
        </>
      )}

      <LaunchModal definition={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
