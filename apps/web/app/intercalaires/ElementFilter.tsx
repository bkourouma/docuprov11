'use client';

import { Input } from 'antd';
import { useT } from '../i18n/LocaleProvider';
import { icons } from '../theme/icons';

/** Filtre de la liste des éléments. L'invite disparaît à la saisie : le champ porte son propre nom. */
export function ElementFilter({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const { t } = useT();
  const label = t('Filtrer les éléments…');
  return (
    <Input
      allowClear
      aria-label={label}
      placeholder={label}
      prefix={
        <icons.search
          size={16}
          strokeWidth={1.75}
          style={{ color: 'var(--ant-color-text-tertiary)' }}
        />
      }
      value={value}
      onChange={(e) => onChange(e.target.value)}
      style={{ marginBottom: 12 }}
    />
  );
}
