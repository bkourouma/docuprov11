import { StateMark } from '../../../components/StateMark';
import { icons, iconDefaults } from '../../../theme/icons';

/** Nature de l'élément : l'icône ET le libellé disent la même chose (la teinte ne porte jamais seule). */
export function NatureTag({ kind }: { kind: number }) {
  return kind === 1 ? (
    <StateMark tone="brand" icon={<icons.sparkle {...iconDefaults} size={14} aria-hidden="true" />}>
      Validation d’agent
    </StateMark>
  ) : (
    <StateMark tone="neutral" icon={<icons.users {...iconDefaults} size={14} aria-hidden="true" />}>
      Tâche humaine
    </StateMark>
  );
}
