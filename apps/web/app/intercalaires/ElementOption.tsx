'use client';

import { Checkbox } from 'antd';
import { radii } from '../theme/tokens';

/**
 * Ligne à cocher d'un élément. Le libellé est l'enfant de la case : c'est lui qui nomme le champ
 * (le `<label>` posé par antd entoure la case et son texte).
 */
export function ElementOption({
  label,
  depth,
  checked,
  onChange,
}: {
  label: string;
  depth: number;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <Checkbox
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      style={{
        display: 'flex',
        alignItems: 'center',
        padding: '6px 8px',
        paddingInlineStart: 8 + depth * 20,
        borderRadius: radii.base,
      }}
    >
      {label}
    </Checkbox>
  );
}
