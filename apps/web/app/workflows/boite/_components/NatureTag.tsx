import { StateMark } from '../../../components/StateMark';
import { useT } from '../../../i18n/LocaleProvider';
import { icons, iconDefaults } from '../../../theme/icons';

/** Nature de l'élément : l'icône ET le libellé disent la même chose (la teinte ne porte jamais seule). */
export function NatureTag({ kind }: { kind: number }) {
  const { t } = useT();
  return kind === 1 ? (
    <StateMark tone="brand" icon={<icons.sparkle {...iconDefaults} size={14} aria-hidden="true" />}>
      {t('Validation d’agent')}
    </StateMark>
  ) : (
    <StateMark tone="neutral" icon={<icons.users {...iconDefaults} size={14} aria-hidden="true" />}>
      {t('Tâche humaine')}
    </StateMark>
  );
}
