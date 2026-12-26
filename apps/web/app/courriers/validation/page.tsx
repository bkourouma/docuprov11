'use client';

import { useCallback, useState } from 'react';
import { Button, Space, Typography } from 'antd';
import type { TableRowSelection } from 'antd/es/table/interface';
import { useT } from '../../i18n/LocaleProvider';
import { PageHeader } from '../../components/PageHeader';
import { MailWorklist } from '../../components/mail/MailWorklist';
import { MailViewer } from '../../components/mail/MailViewer';
import { useConfirm, useNotify } from '../../components/feedback';
import { icons } from '../../theme/icons';
import {
  listValidationDirection,
  validationDirection,
  type MailSummary,
} from '../../lib/courriers';

export default function ValidationPage() {
  const { t, tn, format } = useT();
  const notify = useNotify();
  const { confirm } = useConfirm();
  const [refresh, setRefresh] = useState(0);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    (page: number, pageSize: number) => listValidationDirection({ page, pageSize }),
    [],
  );

  const doBatch = useCallback(() => {
    // Confirmation : l'imputation close ne peut pas être rouverte depuis l'application. Double
    // soumission impossible : le bouton tourne pendant l'envoi (modale ou bouton) et la garde
    // ci-dessous couvre un second clic arrivé avant le rendu.
    if (selected.length === 0 || busy) return;
    const ids = selected;
    const n = ids.length;
    confirm({
      title: tn(
        n,
        'Marquer {count} courrier comme traité ?',
        'Marquer {count} courriers comme traités ?',
        { count: format.number(n) },
      ),
      content: tn(
        n,
        'Les imputations de ce courrier seront closes : il ne sera plus possible de les rouvrir depuis l’application.',
        'Les imputations de ces courriers seront closes : il ne sera plus possible de les rouvrir depuis l’application.',
      ),
      okText: t('Marquer comme traité'),
      onOk: async () => {
        setBusy(true);
        try {
          // L'échec remonte : la modale reste ouverte et le dit.
          const { updated } = await validationDirection(ids);
          notify.success(
            tn(
              updated,
              '{count} courrier marqué comme traité.',
              '{count} courriers marqués comme traités.',
              { count: format.number(updated) },
            ),
          );
          setSelected([]);
          setRefresh((r) => r + 1);
        } finally {
          setBusy(false);
        }
      },
    });
  }, [selected, busy, confirm, notify, t, tn, format]);

  const rowSelection: TableRowSelection<MailSummary> = {
    selectedRowKeys: selected,
    onChange: (keys) => setSelected(keys as number[]),
    getTitleCheckboxProps: () => ({ 'aria-label': t('Sélectionner tous les courriers de la page') }),
    // `aria-label` est transmis à la case, mais absent du type `CheckboxProps`.
    getCheckboxProps: (r) =>
      ({
        'aria-label': t('Sélectionner le courrier {ref}', { ref: r.nReference ?? r.mailId }),
      }) as object,
  };

  const count = selected.length;

  return (
    <div>
      <PageHeader title={t('Validation')} />
      <MailWorklist
        load={load}
        refreshSignal={refresh}
        rowSelection={rowSelection}
        onOpen={(m) => setDetailId(m.mailId)}
        emptyTitle={t('Aucun courrier à traiter')}
      />
      {/* Seule file à sélection multiple : l'action de lot reste dans le champ de vision quand on
          coche des lignes en bas de page. Barre toujours rendue (bouton désactivé à vide) pour ne
          pas décaler la mise en page à la première case cochée. */}
      <div className="da-sticky-actions">
        <Typography.Text type="secondary">
          {count > 0
            ? tn(count, '{count} courrier sélectionné', '{count} courriers sélectionnés', {
                count: format.number(count),
              })
            : t('Sélectionnez des courriers à marquer comme traités.')}
        </Typography.Text>
        <Space>
          {count > 0 && <Button onClick={() => setSelected([])}>{t('Tout désélectionner')}</Button>}
          {/* En lot, l'action ferme des imputations sans retour possible : confirmation (le
              « Marquer traité » à l'unité de la fiche reste en un clic). */}
          <Button
            type="primary"
            icon={<icons.check size={16} />}
            disabled={count === 0}
            loading={busy}
            onClick={doBatch}
          >
            {t('Marquer comme traité')}
          </Button>
        </Space>
      </div>
      <MailViewer
        mailId={detailId}
        onClose={() => setDetailId(null)}
        onChanged={() => setRefresh((r) => r + 1)}
      />
    </div>
  );
}
