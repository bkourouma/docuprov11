'use client';

import { apiJson } from '../../../lib/api';
import { TypeSecurityPage } from '../../../components/security/TypeSecurityPage';
import { useT } from '../../../i18n/LocaleProvider';

interface RoleRow {
  roleId: number;
  name: string;
  isActive: boolean;
}

/**
 * Bénéficiaire collectif = le RÔLE (2026-08-06), plus le « profil » (`app_group`) : l'administration
 * n'expose que les rôles, seuls affectés aux comptes — la liste des profils montrait un référentiel
 * que rien n'alimente. La route garde son nom, qui est aussi la clé de permission stockée en base.
 */
export default function TypeParRolePage() {
  const { t } = useT();
  return (
    <TypeSecurityPage
      scope="role"
      icon="roles"
      title={t('Sécurité type document par rôle')}
      actorLabel={t('Rôle')}
      actorPlaceholder={t('Rôles…')}
      actorsLoader={() =>
        apiJson<RoleRow[]>('/roles').then((rows) =>
          rows.filter((r) => r.isActive).map((r) => ({ value: r.roleId, label: r.name })),
        )
      }
    />
  );
}
