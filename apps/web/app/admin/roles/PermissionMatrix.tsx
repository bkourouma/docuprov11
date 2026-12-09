'use client';

import { useId, useState } from 'react';
import { Button, Checkbox, Typography } from 'antd';
import { useT } from '../../i18n/LocaleProvider';
import { icons } from '../../theme/icons';
import { fontSize, space } from '../../theme/tokens';
import {
  sectionSelection,
  sectionStatusText,
  sectionToggleLabel,
  setSectionAll,
  setSectionValues,
} from './permissions-matrix';

interface MenuItem {
  key: string;
  label: string;
  section: string;
}

/**
 * Matrice des menus d’un rôle : une rangée par section (titre, compteur écrit en toutes lettres,
 * « Tout cocher / Tout décocher »), puis les cases. Toutes les sections sont ouvertes au rendu ;
 * une section repliée à la main garde son compteur visible dans son en-tête.
 */
export function PermissionMatrix({
  sections,
  selected,
  onChange,
  locked,
}: {
  sections: [string, MenuItem[]][];
  selected: string[];
  onChange: (next: string[]) => void;
  /** Rôle système : consultation seule. */
  locked: boolean;
}) {
  const { t } = useT();
  const baseId = useId();
  // Sections repliées par l’utilisateur : vide au départ, donc tout est ouvert dès le rendu.
  const [closed, setClosed] = useState<string[]>([]);
  const toggleOpen = (section: string) =>
    setClosed((prev) => (prev.includes(section) ? prev.filter((s) => s !== section) : [...prev, section]));

  return (
    <div style={{ marginTop: space.sm, borderTop: '1px solid var(--ant-color-border-secondary)' }}>
      {sections.map(([section, items], index) => {
        const sectionKeys = items.map((i) => i.key);
        const sel = sectionSelection(sectionKeys, selected);
        const isOpen = !closed.includes(section);
        const panelId = `${baseId}-panel-${index}`;
        const toggle = sectionToggleLabel(sel.state, t);
        const sectionLabel = t(section);
        return (
          <div
            key={section}
            style={{ borderBottom: '1px solid var(--ant-color-border-secondary)', padding: `${space.sm}px 0` }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: space.sm }}>
              <Button
                type="text"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => toggleOpen(section)}
                icon={isOpen ? <icons.chevronDown size={16} /> : <icons.chevronRight size={16} className="rtl:-scale-x-100" />}
                style={{ fontWeight: 600, fontSize: fontSize.base, paddingInline: space.sm }}
              >
                {sectionLabel}
              </Button>
              <Typography.Text type="secondary" style={{ fontSize: fontSize.sm, flex: 1 }}>
                {sectionStatusText(sel, t)}
                {!isOpen && ` · ${t('section repliée')}`}
              </Typography.Text>
              {!locked && (
                <Button
                  type="link"
                  aria-label={t('{action} : {section}', { action: toggle, section: sectionLabel })}
                  onClick={() => onChange(setSectionAll(selected, sectionKeys, sel.state !== 'all'))}
                >
                  {toggle}
                </Button>
              )}
            </div>
            <div
              id={panelId}
              hidden={!isOpen}
              style={{ padding: `${space.sm}px ${space.sm}px ${space.xs}px` }}
            >
              <Checkbox.Group
                style={{ display: 'flex', flexDirection: 'column', gap: space.sm }}
                options={items.map((i) => ({ label: t(i.label), value: i.key }))}
                value={selected.filter((k) => sectionKeys.includes(k))}
                disabled={locked}
                onChange={(vals) => onChange(setSectionValues(selected, sectionKeys, vals as string[]))}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
