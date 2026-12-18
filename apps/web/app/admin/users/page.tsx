'use client';

import { Tabs } from 'antd';
import { PageHeader } from '../../components/PageHeader';
import { useT } from '../../i18n/LocaleProvider';
import { InvitationsPanel } from './InvitationsPanel';
import { UsersPanel } from './UsersPanel';

export default function UsersAdminPage() {
  const { t } = useT();
  return (
    <div>
      <PageHeader title={t('Utilisateurs')} />
      <Tabs
        defaultActiveKey="users"
        items={[
          { key: 'users', label: t('Comptes'), children: <UsersPanel /> },
          { key: 'invitations', label: t('Invitations'), children: <InvitationsPanel /> },
        ]}
      />
    </div>
  );
}
