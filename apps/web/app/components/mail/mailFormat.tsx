import { Typography } from 'antd';
import dayjs from 'dayjs';
import type { MailInputationView } from '../../lib/courriers';
import { fontSize } from '../../theme/tokens';

export const fmt = (iso: string | null) => (iso ? dayjs(iso).format('DD/MM/YYYY') : '—');
/**
 * Délai restant avant une échéance, en jours calendaires : « retard 3 j », « aujourd’hui »,
 * « dans 2 j ». Même formulation que la colonne « Date butoir » des listes. `tone` : rouge en
 * retard, ambre à trois jours ou moins, neutre au-delà (la couleur ne porte jamais seule l'état).
 */
export function deadlineDelay(
  iso: string,
  now: dayjs.Dayjs = dayjs(),
): { days: number; label: string; tone: 'late' | 'soon' | 'normal' } | null {
  const deadline = dayjs(iso);
  if (!deadline.isValid()) return null;
  const days = deadline.startOf('day').diff(now.startOf('day'), 'day');
  if (days < 0) return { days, label: `retard ${Math.abs(days)} j`, tone: 'late' };
  return {
    days,
    label: days === 0 ? 'aujourd’hui' : `dans ${days} j`,
    tone: days <= 3 ? 'soon' : 'normal',
  };
}

/** Date butoir suivie de son délai (« 19/11/2026 · retard 3 j »), colorée comme dans les listes. */
export function DeadlineValue({ iso, treated }: { iso: string | null; treated: boolean }) {
  if (!iso) return <>—</>;
  const delay = treated ? null : deadlineDelay(iso);
  if (!delay) return <>{fmt(iso)}</>;
  if (delay.tone === 'normal') {
    return (
      <span style={{ whiteSpace: 'nowrap' }}>
        {fmt(iso)}
        <span style={{ color: 'var(--ant-color-text-secondary)' }}> · {delay.label}</span>
      </span>
    );
  }
  return (
    <span
      style={{
        color: delay.tone === 'late' ? 'var(--ant-color-error)' : 'var(--ant-color-warning)',
        fontWeight: 600,
        whiteSpace: 'nowrap',
      }}
    >
      {fmt(iso)} · {delay.label}
    </span>
  );
}

export const fmtDt = (iso: string | null) => (iso ? dayjs(iso).format('DD/MM/YYYY HH:mm') : '—');

/**
 * `Actor.label` = « Nom — Groupe » (§08 Actor) : ne garde que la personne. Le groupe ne sert qu'à
 * lever l'ambiguïté dans les listes de sélection ; partout ailleurs il n'apporte que du bruit.
 * Le repli sur `label` couvre un libellé sans séparateur (et rend la fonction totale).
 */
export const personName = (label: string) => label.split(' — ')[0] ?? label;

/**
 * Historique d'une imputation : création → échéance → traitement. Trois jalons, tous issus de la
 * ligne `mail_inputation` (pas d'appel supplémentaire). L'échéance passée et non tenue ressort en
 * rouge — c'est le seul signal de retard visible depuis la visionneuse.
 */
export function imputationHistory(
  i: MailInputationView,
  actorLabel: (userGroupId: number) => string,
): Array<{ color: string; children: React.ReactNode }> {
  const overdue =
    i.deadline != null && i.dateTreated == null && dayjs(i.deadline).isBefore(dayjs());
  const items = [
    {
      color: 'var(--ant-color-primary)',
      children: (
        <Typography.Text type="secondary" style={{ fontSize: fontSize.xs }}>
          Créée le {fmtDt(i.createdAt)}
          {i.createdBy != null ? ` par ${actorLabel(i.createdBy)}` : ''}
        </Typography.Text>
      ),
    },
  ];
  if (i.deadline) {
    items.push({
      color: overdue ? 'var(--ant-color-error)' : 'var(--ant-color-text-quaternary)',
      children: (
        <Typography.Text type={overdue ? 'danger' : 'secondary'} style={{ fontSize: fontSize.xs }}>
          Échéance {fmtDt(i.deadline)}
          {overdue ? ' — dépassée' : ''}
        </Typography.Text>
      ),
    });
  }
  // Tant que l'imputation n'est pas traitée, on ne rajoute rien : la création (et l'échéance
  // éventuelle) suffisent, pas besoin d'un jalon « en attente ».
  if (i.dateTreated) {
    items.push({
      color: 'var(--ant-color-success)',
      children: (
        <Typography.Text type="success" style={{ fontSize: fontSize.xs }}>
          Traitée le {fmtDt(i.dateTreated)}
        </Typography.Text>
      ),
    });
  }
  return items;
}
