'use client';

import { useMemo } from 'react';
import { Button, Input, Select } from 'antd';
import { icons, iconDefaults } from '../../../theme/icons';
import { useT } from '../../../i18n/LocaleProvider';
import {
  dueOptions,
  inboxStatusGroups,
  natureOptions,
  sortOptions,
  type InboxDueFilter,
  type InboxFilters as Filters,
  type InboxNatureFilter,
  type InboxSort,
  type InboxStatusGroup,
} from '../../_lib/inbox-logic';

/** Barre de filtres : chaque contrôle a un libellé visible relié par `htmlFor`. */
export function InboxFilters({
  group,
  filters,
  sort,
  canReset,
  onGroup,
  onFilters,
  onSort,
  onReset,
}: {
  group: InboxStatusGroup;
  filters: Filters;
  sort: InboxSort;
  canReset: boolean;
  onGroup: (g: InboxStatusGroup) => void;
  onFilters: (f: Filters) => void;
  onSort: (s: InboxSort) => void;
  onReset: () => void;
}) {
  const { t } = useT();
  const groupOptions = useMemo(() => inboxStatusGroups(t).map((g) => ({ value: g.value, label: g.label })), [t]);
  const natures = useMemo(() => [...natureOptions(t)], [t]);
  const dues = useMemo(() => [...dueOptions(t)], [t]);
  const sorts = useMemo(() => [...sortOptions(t)], [t]);
  return (
    <div className="wf-toolbar wfb-filters" role="search" aria-label={t('Filtrer la boîte de tâches')}>
      <div className="wf-field">
        <label htmlFor="wfb-group">{t('Statut')}</label>
        <Select
          id="wfb-group"
          value={group}
          onChange={(v: InboxStatusGroup) => onGroup(v)}
          options={groupOptions}
        />
      </div>
      <div className="wf-field">
        <label htmlFor="wfb-nature">{t('Nature')}</label>
        <Select
          id="wfb-nature"
          value={filters.nature}
          onChange={(v: InboxNatureFilter) => onFilters({ ...filters, nature: v })}
          options={natures}
        />
      </div>
      <div className="wf-field">
        <label htmlFor="wfb-due">{t('Échéance')}</label>
        <Select
          id="wfb-due"
          value={filters.due}
          onChange={(v: InboxDueFilter) => onFilters({ ...filters, due: v })}
          options={dues}
        />
      </div>
      <div className="wf-field wfb-search">
        <label htmlFor="wfb-text">{t('Recherche')}</label>
        <Input
          id="wfb-text"
          allowClear
          value={filters.text}
          placeholder={t('Titre, workflow ou étape')}
          prefix={<icons.search {...iconDefaults} size={16} aria-hidden="true" />}
          onChange={(e) => onFilters({ ...filters, text: e.target.value })}
        />
      </div>
      <div className="wf-field">
        <label htmlFor="wfb-sort">{t('Tri')}</label>
        <Select id="wfb-sort" value={sort} onChange={(v: InboxSort) => onSort(v)} options={sorts} />
      </div>
      {canReset && (
        <Button icon={<icons.reset {...iconDefaults} />} onClick={onReset}>
          {t('Réinitialiser')}
        </Button>
      )}
    </div>
  );
}
