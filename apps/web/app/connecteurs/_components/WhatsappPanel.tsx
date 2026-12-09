'use client';

import { Alert, Button, Card, Descriptions, Table, Typography } from 'antd';
import type { TableColumnsType } from 'antd';
import { useT } from '../../i18n/LocaleProvider';
import { StateMark, type MarkTone } from '../../components/StateMark';
import { API_BASE } from '../../lib/api';
import type { GedConnectorView } from '../../lib/connecteurs';
import { space as spacing } from '../../theme/tokens';
import { ConnectorStatusTag } from './ConnectorBadges';
import { useDocuproGroups } from './useDocuproGroups';
import {
  readWhatsappSendersMasked,
  readWhatsappValues,
  whatsappWebhookUrl,
  type WhatsappSenderView,
} from './whatsapp-config';

const dash = <Typography.Text type="secondary">—</Typography.Text>;

/** Indicateur oui/non : le sens est porté par le texte, la teinte n'est qu'un renfort. */
const flag = (on: boolean, yes: string, no: string, offTone: MarkTone = 'neutral') =>
  on ? (
    <StateMark tone="success">{yes}</StateMark>
  ) : (
    <StateMark tone={offTone}>{no}</StateMark>
  );

/**
 * Panneau « WhatsApp Business » de la page de détail : état, URL du webhook à saisir dans Meta,
 * indicateurs et expéditeurs autorisés. Aucun numéro complet n'est affiché (masquage dès la lecture)
 * et aucun secret n'est connu de cette page (booléen `hasCredentials` seulement).
 */
export function WhatsappPanel({ connector }: { connector: GedConnectorView }) {
  const { t } = useT();
  const groups = useDocuproGroups();
  const values = readWhatsappValues(connector);
  const senders = readWhatsappSendersMasked(connector);
  const webhook = whatsappWebhookUrl(connector.gedSourceConnectorId, API_BASE);

  const columns: TableColumnsType<WhatsappSenderView> = [
    {
      title: t('Numéro (masqué)'),
      dataIndex: 'masked',
      render: (v: string) => <Typography.Text code>{v}</Typography.Text>,
    },
    { title: t('Libellé'), dataIndex: 'label', render: (v: string) => v || dash },
    {
      title: t('Groupe DocuPro'),
      dataIndex: 'userGroupId',
      render: (id: number | null) =>
        id === null ? (
          <Typography.Text type="secondary">{t('Groupes de repli')}</Typography.Text>
        ) : (
          groups.labelOf(id)
        ),
    },
  ];

  return (
    <Card title="WhatsApp Business" style={{ marginBottom: spacing.lg }}>
      <Descriptions
        column={{ xs: 1, sm: 1, md: 2, lg: 2 }}
        size="small"
        bordered
        items={[
          {
            key: 'state',
            label: t('État'),
            children: (
              <>
                <ConnectorStatusTag status={connector.status} />{' '}
                {flag(connector.isActive, t('Actif'), t('Inactif'))}
              </>
            ),
          },
          {
            key: 'phoneNumberId',
            label: t('Identifiant du numéro WhatsApp (Phone Number ID)'),
            children: values.phoneNumberId || dash,
          },
          {
            key: 'ack',
            label: t('Accusé de réception'),
            children: flag(values.ackEnabled !== false, t('Activé'), t('Désactivé')),
          },
          {
            key: 'refuse',
            label: t('Refus poli aux inconnus'),
            children: flag(values.refuseUnknownSenders === true, t('Activé'), t('Désactivé')),
          },
          {
            key: 'secrets',
            label: t('Secrets'),
            children: flag(
              connector.hasCredentials,
              t('Enregistrés'),
              t('Non enregistrés'),
              'warning',
            ),
          },
          {
            key: 'webhook',
            label: t('Adresse de rappel (URL du webhook)'),
            span: 'filled' as const,
            children: (
              <>
                <Typography.Text
                  code
                  copyable={{ text: webhook.url, tooltips: [t('Copier l’URL'), t('URL copiée')] }}
                  style={{ wordBreak: 'break-all' }}
                >
                  {webhook.url}
                </Typography.Text>
                {!webhook.complete && (
                  <Typography.Paragraph type="secondary" style={{ margin: `${spacing.xs}px 0 0` }}>
                    {t('Ceci est le chemin : préfixez-le par l’adresse publique (HTTPS) de l’API.')}
                  </Typography.Paragraph>
                )}
              </>
            ),
          },
        ]}
      />

      <Alert
        style={{ marginTop: spacing.lg }}
        type="info"
        showIcon
        message={t('À saisir dans la console Meta')}
        description={t(
          'Dans la console Meta, ouvrez la configuration du webhook WhatsApp : collez l’URL ci-dessus (adresse de rappel) et le jeton de vérification (« Verify token ») enregistré dans DocuPro. Le secret de l’application (« App secret ») doit aussi être celui de votre application Meta : il sert à vérifier la signature des messages. Ces valeurs ne sont jamais réaffichées ici.',
        )}
      />
      {connector.lastError && (
        <Alert
          style={{ marginTop: spacing.lg }}
          type="error"
          showIcon
          message={t('Dernière erreur')}
          description={connector.lastError}
        />
      )}

      <Typography.Title level={5} style={{ marginTop: spacing.lg }}>
        {t('Expéditeurs autorisés')}
      </Typography.Title>
      <Table<WhatsappSenderView>
        size="small"
        rowKey={(_, index) => String(index)}
        columns={columns}
        dataSource={senders}
        pagination={false}
        scroll={{ x: 'max-content' }}
        locale={{
          emptyText: t('Aucun expéditeur autorisé : tous les messages sont refusés.'),
        }}
      />
      {groups.failed && (
        <Typography.Paragraph type="secondary" role="alert" style={{ margin: `${spacing.sm}px 0 0` }}>
          {t('Les noms des groupes n’ont pas pu être chargés : leurs numéros sont affichés à la place.')}{' '}
          <Button type="link" onClick={groups.reload} style={{ padding: 0, height: 'auto' }}>
            {t('Réessayer')}
          </Button>
        </Typography.Paragraph>
      )}
    </Card>
  );
}
