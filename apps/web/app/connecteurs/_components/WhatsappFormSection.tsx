'use client';

import { Alert, Checkbox, Divider, Form, Input, InputNumber, Select, Typography } from 'antd';
import { useT } from '../../i18n/LocaleProvider';
import { space as spacing } from '../../theme/tokens';
import type { TFunction } from '../../i18n/types';
import { LookupRetry } from './LookupRetry';
import { useDocuproGroups } from './useDocuproGroups';
import { WhatsappSendersEditor } from './WhatsappSendersEditor';
import { DEFAULT_GRAPH_API_VERSION, toGroupId } from './whatsapp-config';

/** Libellés et aides des trois secrets, dans la langue demandée (jamais de `t()` au niveau module). */
const secretFields = (t: TFunction) =>
  [
    {
      name: 'accessToken',
      label: t('Jeton d’accès (Access token)'),
      help: t(
        'Jeton généré dans la console Meta : il permet à DocuPro de télécharger les documents reçus.',
      ),
    },
    {
      name: 'appSecret',
      label: t('Secret de l’application (App secret)'),
      help: t(
        'Dans la console Meta, paramètres de base de votre application : il sert à vérifier la signature des messages reçus.',
      ),
    },
    {
      name: 'verifyToken',
      label: t('Jeton de vérification (Verify token)'),
      help: t(
        'Texte de votre choix, à recopier à l’identique dans la configuration du webhook côté Meta.',
      ),
    },
  ] as const;

/**
 * Sous-formulaire du connecteur WhatsApp Business. Champs sous `whatsapp.*` dans le formulaire parent.
 * Secrets : jamais pré-remplis ; à l'édition, ils ne sont envoyés que si « Remplacer les secrets » est
 * cochée (et alors les trois sont exigés).
 */
export function WhatsappFormSection({
  editing,
  hasCredentials,
  replaceSecrets,
}: {
  editing: boolean;
  hasCredentials: boolean;
  replaceSecrets: boolean;
}) {
  const { t } = useT();
  const groups = useDocuproGroups();
  const askSecrets = !editing || !hasCredentials || replaceSecrets;

  return (
    <>
      <Divider orientation="start" plain>
        WhatsApp Business
      </Divider>
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: spacing.lg }}
        message={t(
          'Mode Copie, sans synchronisation planifiée : WhatsApp envoie les messages à l’adresse de rappel (webhook) de DocuPro, qui les copie.',
        )}
      />
      <Form.Item
        name={['whatsapp', 'phoneNumberId']}
        label={t('Numéro WhatsApp Business (Phone Number ID)')}
        extra={t(
          'Identifiant du numéro dans la console Meta (page WhatsApp, Configuration de l’API), chiffres uniquement : ce n’est pas le numéro de téléphone.',
        )}
        rules={[
          {
            required: true,
            whitespace: true,
            message: t('Renseignez l’identifiant du numéro (Phone Number ID)'),
          },
          {
            pattern: /^\s*\d+\s*$/,
            message: t('L’identifiant du numéro (Phone Number ID) ne contient que des chiffres'),
          },
        ]}
      >
        <Input autoComplete="off" inputMode="numeric" maxLength={40} />
      </Form.Item>
      <Form.Item
        name={['whatsapp', 'graphApiVersion']}
        label={t('Version de l’API Graph de Meta')}
        extra={t(
          'Version de l’interface de Meta (Graph API) utilisée pour répondre et télécharger. Vide : {version}.',
          { version: DEFAULT_GRAPH_API_VERSION },
        )}
        rules={[{ pattern: /^\s*v\d+\.\d+\s*$|^\s*$/, message: t('Format attendu : v21.0') }]}
      >
        <Input autoComplete="off" placeholder={DEFAULT_GRAPH_API_VERSION} maxLength={12} />
      </Form.Item>
      <Form.Item
        name={['whatsapp', 'maxFileMio']}
        label={t('Taille maximale d’un document (Mio)')}
        extra={t('Peut seulement resserrer la limite générale des connecteurs.')}
      >
        <InputNumber min={0.1} precision={2} style={{ width: '100%' }} />
      </Form.Item>
      <Form.Item name={['whatsapp', 'ackEnabled']} valuePropName="checked">
        <Checkbox>{t('Envoyer l’accusé de réception')}</Checkbox>
      </Form.Item>
      <Form.Item name={['whatsapp', 'refuseUnknownSenders']} valuePropName="checked">
        <Checkbox>{t('Répondre poliment aux expéditeurs inconnus')}</Checkbox>
      </Form.Item>

      <Divider orientation="start" plain>
        {t('Secrets')}
      </Divider>
      {editing && hasCredentials && (
        <>
          <Alert
            type="info"
            showIcon
            style={{ marginBottom: spacing.lg }}
            message={t('Secrets enregistrés (••••••••)')}
            description={t(
              'Ils ne sont jamais réaffichés. Pour les changer, cochez « Remplacer les secrets » : les trois valeurs sont alors à ressaisir.',
            )}
          />
          <Form.Item name={['whatsapp', 'replaceSecrets']} valuePropName="checked">
            <Checkbox>{t('Remplacer les secrets')}</Checkbox>
          </Form.Item>
        </>
      )}
      {askSecrets &&
        secretFields(t).map((s) => (
          <Form.Item
            key={s.name}
            name={['whatsapp', 'secrets', s.name]}
            label={s.label}
            extra={s.help}
            rules={[{ required: true, message: t('Renseignez « {label} »', { label: s.label }) }]}
          >
            <Input.Password autoComplete="new-password" />
          </Form.Item>
        ))}

      <Divider orientation="start" plain>
        {t('Expéditeurs autorisés')}
      </Divider>
      <Typography.Text strong id="wa-senders-label">
        {t('Seuls ces numéros peuvent déposer des documents')}
      </Typography.Text>
      <Typography.Paragraph type="secondary" style={{ marginTop: spacing.xs }}>
        {t(
          'Le groupe choisi pour un expéditeur reçoit la consultation de ses documents ; sans groupe, ce sont les groupes de repli.',
        )}
      </Typography.Paragraph>
      <WhatsappSendersEditor groups={groups} />

      <Divider orientation="start" plain>
        {t('Droits d’origine')}
      </Divider>
      <Form.Item
        name={['whatsapp', 'fallbackGroupIds']}
        label={t('Groupes de repli')}
        required
        extra={
          groups.failed ? (
            <LookupRetry kind="groups" onRetry={groups.reload} />
          ) : (
            t('Groupes qui voient les documents d’un expéditeur sans groupe.')
          )
        }
        rules={[
          {
            validator: async (_, value: (number | string)[] | undefined) => {
              const list = value ?? [];
              if (list.length === 0) throw new Error(t('Choisissez au moins un groupe de repli'));
              if (list.some((v) => toGroupId(v) === null)) {
                throw new Error(t('Saisissez uniquement des numéros de groupe positifs'));
              }
            },
          },
        ]}
      >
        <Select
          mode={groups.loaded ? 'multiple' : 'tags'}
          showSearch
          optionFilterProp="label"
          aria-label={t('Groupes de repli')}
          placeholder={groups.loaded ? t('Choisir des groupes') : t('Numéros de groupes (ex. 3)')}
          options={groups.options}
          tokenSeparators={[',', ' ']}
        />
      </Form.Item>
    </>
  );
}
