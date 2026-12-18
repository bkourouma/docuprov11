import { Typography } from 'antd';
import dayjs from 'dayjs';
import type { MailInputationView } from '../../lib/courriers';
import { fontSize } from '../../theme/tokens';
import { DEFAULT_LOCALE, type Locale } from '../../i18n/config';
import { formatDate, formatDateTime } from '../../i18n/format';
import { useT } from '../../i18n/LocaleProvider';
import { createTranslator, interpolate, type Translator } from '../../i18n/translate';
import type { TFunction } from '../../i18n/types';

/** Traduction « neutre » (français, repli sur la clé) : valeur par défaut des fonctions de logique. */
const frT: TFunction = (key, vars) => interpolate(key, vars);
const frTranslator: Pick<Translator, 't' | 'format'> = createTranslator(DEFAULT_LOCALE, {});

/** Date courte dans la langue (jj/mm/aaaa en français) ; `—` si absente ou invalide. */
export const fmt = (iso: string | null, locale: Locale = DEFAULT_LOCALE) =>
  (iso ? formatDate(locale, iso) : '') || '—';
/**
 * Délai restant avant une échéance, en jours calendaires : « retard 3 j », « aujourd’hui »,
 * « dans 2 j ». Même formulation que la colonne « Date butoir » des listes. `tone` : rouge en
 * retard, ambre à trois jours ou moins, neutre au-delà (la couleur ne porte jamais seule l'état).
 */
export function deadlineDelay(
  iso: string,
  now: dayjs.Dayjs = dayjs(),
  t: TFunction = frT,
): { days: number; label: string; tone: 'late' | 'soon' | 'normal' } | null {
  const deadline = dayjs(iso);
  if (!deadline.isValid()) return null;
  const days = deadline.startOf('day').diff(now.startOf('day'), 'day');
  if (days < 0) return { days, label: t('retard {n} j', { n: Math.abs(days) }), tone: 'late' };
  return {
    days,
    label: days === 0 ? t('aujourd’hui') : t('dans {n} j', { n: days }),
    tone: days <= 3 ? 'soon' : 'normal',
  };
}

/** Date butoir suivie de son délai (« 19/11/2026 · retard 3 j »), colorée comme dans les listes. */
export function DeadlineValue({ iso, treated }: { iso: string | null; treated: boolean }) {
  const { t, locale } = useT();
  if (!iso) return <>—</>;
  const delay = treated ? null : deadlineDelay(iso, dayjs(), t);
  if (!delay) return <>{fmt(iso, locale)}</>;
  if (delay.tone === 'normal') {
    return (
      <span style={{ whiteSpace: 'nowrap' }}>
        {fmt(iso, locale)}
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
      {fmt(iso, locale)} · {delay.label}
    </span>
  );
}

/** Date et heure courtes dans la langue (jj/mm/aaaa hh:mm en français) ; `—` si absente ou invalide. */
export const fmtDt = (iso: string | null, locale: Locale = DEFAULT_LOCALE) =>
  (iso ? formatDateTime(locale, iso) : '') || '—';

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
  tr: Pick<Translator, 't' | 'format'> = frTranslator,
): Array<{ color: string; children: React.ReactNode }> {
  const { t, format } = tr;
  const dt = (iso: string | null) => format.dateTime(iso) || '—';
  const overdue =
    i.deadline != null && i.dateTreated == null && dayjs(i.deadline).isBefore(dayjs());
  const items = [
    {
      color: 'var(--ant-color-primary)',
      children: (
        <Typography.Text type="secondary" style={{ fontSize: fontSize.xs }}>
          {i.createdBy != null
            ? t('Créée le {date} par {name}', { date: dt(i.createdAt), name: actorLabel(i.createdBy) })
            : t('Créée le {date}', { date: dt(i.createdAt) })}
        </Typography.Text>
      ),
    },
  ];
  if (i.deadline) {
    items.push({
      color: overdue ? 'var(--ant-color-error)' : 'var(--ant-color-text-quaternary)',
      children: (
        <Typography.Text type={overdue ? 'danger' : 'secondary'} style={{ fontSize: fontSize.xs }}>
          {/* Enfants en tableau : la forme attendue par le test de la chronologie. */}
          {[
            overdue
              ? t('Échéance {date} — dépassée', { date: dt(i.deadline) })
              : t('Échéance {date}', { date: dt(i.deadline) }),
          ]}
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
          {t('Traitée le {date}', { date: dt(i.dateTreated) })}
        </Typography.Text>
      ),
    });
  }
  return items;
}
