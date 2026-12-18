'use client';

import { Button, Dropdown, type MenuProps } from 'antd';
import { Languages } from 'lucide-react';
import { LOCALES, LOCALE_NAMES } from './config';
import { useT, useLocale } from './LocaleProvider';

/**
 * Sélecteur de langue : bouton « globe + code de la langue » ouvrant la liste des langues,
 * chacune écrite dans sa propre langue. Écrit le cookie `docupro-locale` puis rafraîchit.
 */
export function LanguageSwitcher({ placement = 'bottomRight' }: { placement?: 'bottomRight' | 'bottomLeft' }) {
  const { t } = useT();
  const { locale, setLocale, pending } = useLocale();

  const items: MenuProps['items'] = LOCALES.map((code) => ({
    key: code,
    label: <span lang={code}>{LOCALE_NAMES[code]}</span>,
  }));

  return (
    <Dropdown
      trigger={['click']}
      placement={placement}
      menu={{
        items,
        selectable: true,
        selectedKeys: [locale],
        onClick: ({ key }) => {
          if (key !== locale) setLocale(key as typeof locale);
        },
      }}
    >
      <Button
        type="text"
        loading={pending}
        aria-label={`${t('Langue')} : ${LOCALE_NAMES[locale]}`}
        title={t('Langue')}
        icon={<Languages size={18} strokeWidth={1.75} aria-hidden />}
      >
        <span style={{ fontSize: 12, fontWeight: 600 }}>{locale.toUpperCase()}</span>
      </Button>
    </Dropdown>
  );
}
