'use client';

import { useCallback, useState } from 'react';
import { useConfirm, useNotify } from '../../components/feedback';
import { useT } from '../../i18n/LocaleProvider';
import {
  connecteursApi,
  type ConnectorTestResult,
  type GedConnectorView,
} from '../../lib/connecteurs';
import type { SyncWatch } from './useSyncWatch';

/**
 * Actions d'un connecteur partagées par la liste et le détail : tester, synchroniser,
 * activer/désactiver. `busy` vaut `<action>:<id>` pendant l'appel (un bouton par ligne s'y accroche).
 * `watch` (facultatif) : suivi de la passe lancée par « Synchroniser ».
 */
export function useConnectorActions(onChanged: () => void | Promise<void>, watch?: SyncWatch) {
  const { t } = useT();
  const notify = useNotify();
  const { confirm } = useConfirm();
  const [busy, setBusy] = useState<string | null>(null);

  const run = useCallback(
    async <T>(key: string, fn: () => Promise<T>, failure: string): Promise<T | undefined> => {
      setBusy(key);
      try {
        return await fn();
      } catch (e) {
        notify.error(e, failure);
        return undefined;
      } finally {
        setBusy(null);
      }
    },
    [notify],
  );

  /**
   * `toast: false` : la page affiche elle-même le résultat (fiche : bandeau fermable) ; seul
   * l'échec de l'appel reste dit par message, jamais le même retour deux fois.
   */
  const test = useCallback(
    async (
      c: GedConnectorView,
      opts: { toast?: boolean } = {},
    ): Promise<ConnectorTestResult | undefined> => {
      const result = await run(
        `test:${c.gedSourceConnectorId}`,
        () => connecteursApi.test(c.gedSourceConnectorId),
        t('Test de connexion impossible'),
      );
      if (result && opts.toast !== false) {
        if (result.ok) notify.success(result.message || t('Connexion réussie'));
        else notify.error(null, result.message || t('Connexion refusée'));
      }
      return result;
    },
    [run, notify, t],
  );

  const sync = useCallback(
    async (c: GedConnectorView) => {
      const id = c.gedSourceConnectorId;
      const r = await run(
        `sync:${id}`,
        async () => {
          const baseline = watch ? await watch.baseline(id) : null;
          const queued = await connecteursApi.sync(id);
          return { queued, baseline };
        },
        t('Synchronisation impossible'),
      );
      if (r) {
        notify.success(t('Synchronisation demandée : elle démarre en arrière-plan.'));
        watch?.requested(id, r.baseline);
        await onChanged();
      }
    },
    [run, notify, onChanged, watch, t],
  );

  const toggle = useCallback(
    (c: GedConnectorView) => {
      const id = c.gedSourceConnectorId;
      const apply = async () => {
        const r = await run(
          `toggle:${id}`,
          () => (c.isActive ? connecteursApi.deactivate(id) : connecteursApi.activate(id)),
          c.isActive ? t('Désactivation impossible') : t('Activation impossible'),
        );
        if (r) {
          notify.success(c.isActive ? t('Connecteur désactivé') : t('Connecteur activé'));
          await onChanged();
        }
      };
      if (!c.isActive) return apply();
      confirm({
        title: t('Désactiver « {label} » ?', { label: c.label }),
        content: t(
          'Plus aucune synchronisation ne sera lancée tant que le connecteur n’est pas réactivé.',
        ),
        kind: 'deactivate',
        danger: true,
        onOk: apply,
      });
    },
    [run, notify, confirm, onChanged, t],
  );

  return { busy, test, sync, toggle };
}
