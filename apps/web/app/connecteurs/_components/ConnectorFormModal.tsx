'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  Alert,
  Button,
  Divider,
  Form,
  Input,
  InputNumber,
  Modal,
  Radio,
  Select,
  Space,
  Switch,
  Typography,
} from 'antd';
import { useFeedback } from '../../components/feedback';
import { icons, iconDefaults } from '../../theme/icons';
import { space as spacing } from '../../theme/tokens';
import {
  GED_SOURCE_MODE_LABELS,
  GedSourceMode,
  MODE_HELP,
  RIGHTS_HELP,
  buildCreateBody,
  buildUpdateBody,
  connecteursApi,
  hasInvalidIds,
  oauthScopesHelp,
  toFormValues,
  type ConnectorFormValues,
  type GedConnectorFieldDescriptor,
  type GedConnectorTypeInfo,
  type GedConnectorView,
} from '../../lib/connecteurs';
import { LookupRetry } from './LookupRetry';
import { useDocuproDossiers, useDocuproGroups, type GroupOptions } from './useDocuproGroups';
import { WhatsappFormSection } from './WhatsappFormSection';
import {
  buildWhatsappPayload,
  defaultWhatsappValues,
  isWhatsappType,
  readWhatsappValues,
  type WhatsappFormValues,
} from './whatsapp-config';

const SYNC_MIN = 5;
const SYNC_MAX = 10080;

interface Values extends ConnectorFormValues {
  intervalKind?: 'manual' | 'every';
  /** Sous-formulaire du type `whatsapp` (lot 2c). */
  whatsapp?: WhatsappFormValues;
}

const ALL_MODES = [
  GedSourceMode.Copie,
  GedSourceMode.IndexationEnPlace,
  GedSourceMode.Synchro,
] as const;

/**
 * Marque de champ du registre : astérisque à l'encre secondaire (jamais en rouge, ce n'est pas un
 * problème) pour un champ obligatoire, « (facultatif) » pour les autres. Un libellé vide (simple
 * espace réservé à l'alignement d'une rangée) n'est pas marqué.
 */
const requiredMark = (label: ReactNode, info: { required: boolean }): ReactNode => {
  if (typeof label === 'string' && label.trim() === '') return label;
  return (
    <>
      {label}
      <span aria-hidden={info.required || undefined} style={markStyle}>
        {info.required ? '*' : '(facultatif)'}
      </span>
    </>
  );
};
const markStyle = { marginLeft: spacing.xs, color: 'var(--ant-color-text-secondary)' } as const;

/**
 * Groupes de repli : liste à libellés (recherche) quand le référentiel est chargé, sinon saisie des
 * numéros en repli. La valeur du formulaire reste le texte « 3, 7 » attendu par `lib/connecteurs`.
 */
function FallbackGroupsInput({
  id,
  value,
  onChange,
  groups,
}: {
  id?: string;
  value?: string;
  onChange?: (v: string) => void;
  groups: GroupOptions;
}) {
  if (!groups.loaded) {
    return (
      <Input
        id={id}
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        placeholder="ex. 3, 7"
      />
    );
  }
  const ids = (value ?? '')
    .split(/[\s,;]+/)
    .filter(Boolean)
    .map(Number)
    .filter((n) => Number.isSafeInteger(n) && n > 0);
  return (
    <Select
      id={id}
      mode="multiple"
      showSearch
      optionFilterProp="label"
      placeholder="Choisir des groupes"
      value={ids}
      options={groups.options}
      onChange={(v: number[]) => onChange?.(v.join(', '))}
    />
  );
}

/** Un champ du registre rendu selon son `kind`. Les mots de passe ne sont jamais pré-remplis. */
function DynamicField({
  group,
  field,
  required,
  extraRules,
}: {
  group: 'config' | 'credentials';
  field: GedConnectorFieldDescriptor;
  required: boolean;
  extraRules?: { validator: (rule: unknown, value: unknown) => Promise<void> }[];
}) {
  const label = field.label;
  const common = {
    name: [group, field.name],
    label,
    extra: field.help,
    rules: [
      ...(required ? [{ required: true, message: `Renseignez « ${label} »` }] : []),
      ...(extraRules ?? []),
    ],
  };
  switch (field.kind) {
    case 'boolean':
      return (
        <Form.Item {...common} valuePropName="checked">
          <Switch aria-label={label} />
        </Form.Item>
      );
    case 'number':
      return (
        <Form.Item {...common}>
          <InputNumber style={{ width: '100%' }} placeholder={field.placeholder} />
        </Form.Item>
      );
    case 'password':
      return (
        <Form.Item {...common}>
          <Input.Password autoComplete="new-password" placeholder={field.placeholder} />
        </Form.Item>
      );
    case 'textarea':
      return (
        <Form.Item {...common}>
          <Input.TextArea rows={3} placeholder={field.placeholder} />
        </Form.Item>
      );
    default:
      return (
        <Form.Item {...common}>
          <Input autoComplete="off" placeholder={field.placeholder} />
        </Form.Item>
      );
  }
}

/**
 * Création et modification d'un connecteur (même formulaire, en modale comme SpaceFormModal).
 *
 * Sécurité : les identifiants ne sont JAMAIS pré-remplis (l'API ne les renvoie pas). À l'édition,
 * laisser vide les conserve ; « Effacer les identifiants » envoie `credentials: null`. Le formulaire
 * est vidé à l'ouverture et après enregistrement.
 */
export function ConnectorFormModal({
  open,
  types,
  connector,
  onClose,
  onSaved,
}: {
  open: boolean;
  types: GedConnectorTypeInfo[];
  /** Absent = création. */
  connector?: GedConnectorView;
  onClose: () => void;
  onSaved: (saved: GedConnectorView) => void;
}) {
  const { message } = useFeedback();
  const [form] = Form.useForm<Values>();
  const [saving, setSaving] = useState(false);
  const [clearCredentials, setClearCredentials] = useState(false);
  const typeId = Form.useWatch('connectorType', form) as string | undefined;
  const intervalKind = Form.useWatch('intervalKind', form);
  const mode = Form.useWatch('mode', form) as GedSourceMode | undefined;
  const replaceWaSecrets = Form.useWatch(['whatsapp', 'replaceSecrets'], form) === true;
  const targetDossierId = Form.useWatch('targetDossierId', form) as number | null | undefined;
  const isWa = isWhatsappType(typeId);
  const groups = useDocuproGroups(open);
  const dossiers = useDocuproDossiers(open);
  const editing = !!connector;
  const Add = icons.add;
  const Remove = icons.delete;

  const info = useMemo(() => types.find((t) => t.type === typeId), [types, typeId]);
  const modes = info?.supportedModes?.length ? info.supportedModes : [...ALL_MODES];

  useEffect(() => {
    if (!open) return;
    setClearCredentials(false);
    form.resetFields();
    if (connector) {
      const base = toFormValues(
        connector,
        types.find((t) => t.type === connector.connectorType),
      );
      const initial: Values = {
        ...base,
        intervalKind: connector.syncIntervalMinutes ? 'every' : 'manual',
        ...(isWhatsappType(connector.connectorType)
          ? { whatsapp: readWhatsappValues(connector) }
          : {}),
      };
      form.setFieldsValue(initial as Parameters<typeof form.setFieldsValue>[0]);
    } else {
      form.setFieldsValue({
        connectorType: types[0]?.type,
        mode: types[0]?.supportedModes?.[0] ?? GedSourceMode.Copie,
        intervalKind: 'manual',
        syncIntervalMinutes: null,
        principalMap: [],
        fallbackGroups: '',
        config: {},
        credentials: {},
        whatsapp: defaultWhatsappValues(),
      });
    }
  }, [open, connector, types, form]);

  const onTypeChange = (t: string) => {
    const next = types.find((x) => x.type === t);
    const supported = next?.supportedModes ?? [];
    form.setFieldsValue({ config: {}, credentials: {}, whatsapp: defaultWhatsappValues() });
    if (isWhatsappType(t)) {
      // Connecteur à événements : mode Copie forcé, jamais de synchronisation planifiée.
      form.setFieldsValue({ mode: GedSourceMode.Copie, intervalKind: 'manual' });
      form.setFieldValue('syncIntervalMinutes', null);
      return;
    }
    if (mode === undefined || (supported.length > 0 && !supported.includes(mode))) {
      form.setFieldValue('mode', supported[0] ?? GedSourceMode.Copie);
    }
  };

  const submit = async (v: Values) => {
    setSaving(true);
    try {
      if (isWhatsappType(v.connectorType)) {
        const built = buildWhatsappPayload(v.whatsapp ?? {}, {
          editing,
          existingConfig: connector?.config ?? null,
        });
        if (!built.ok) {
          message.error(built.errors.join(' '));
          return;
        }
        const { mode: waMode, syncIntervalMinutes, config, credentials } = built.payload;
        const common = {
          label: (v.label ?? '').trim(),
          mode: waMode,
          config,
          syncIntervalMinutes,
          targetDossierId: v.targetDossierId ?? null,
          ...(credentials ? { credentials } : {}),
        };
        const saved = connector
          ? await connecteursApi.update(connector.gedSourceConnectorId, common)
          : await connecteursApi.create({ ...common, connectorType: v.connectorType ?? '' });
        message.success(connector ? 'Connecteur modifié' : 'Connecteur créé');
        form.resetFields();
        onSaved(saved);
        return;
      }
      const values: ConnectorFormValues = {
        ...v,
        syncIntervalMinutes: v.intervalKind === 'every' ? (v.syncIntervalMinutes ?? null) : null,
      };
      const saved = connector
        ? await connecteursApi.update(
            connector.gedSourceConnectorId,
            buildUpdateBody(info, values, connector.config, clearCredentials),
          )
        : await connecteursApi.create(buildCreateBody(info, values));
      message.success(connector ? 'Connecteur modifié' : 'Connecteur créé');
      form.resetFields();
      onSaved(saved);
    } catch (e) {
      message.error(e instanceof Error ? e.message : 'Enregistrement impossible');
    } finally {
      // Les secrets saisis ne restent jamais dans l'état du formulaire après un envoi.
      form.setFieldValue(['whatsapp', 'secrets'], {});
      setSaving(false);
    }
  };

  const keptCredentials = editing && !!connector?.hasCredentials && !clearCredentials;
  const oauthInfo = info?.oauth;
  // Type OAuth : le compte est relié par le bouton « Autoriser », jamais par saisie d'identifiants.
  const credentialFields = oauthInfo ? [] : (info?.credentialFields ?? []);

  /** Remplacement complet : si l'on saisit un identifiant, les champs obligatoires doivent l'être aussi. */
  const wholeSetRule = (f: GedConnectorFieldDescriptor) =>
    keptCredentials && f.required
      ? [
          {
            validator: async (_: unknown, value: unknown) => {
              const entered = form.getFieldValue('credentials') as
                | Record<string, string>
                | undefined;
              const any = Object.values(entered ?? {}).some(
                (x) => typeof x === 'string' && x !== '',
              );
              if (any && !value) {
                throw new Error(
                  `Renseignez « ${f.label} » : la saisie remplace tous les identifiants`,
                );
              }
            },
          },
        ]
      : undefined;

  return (
    <Modal
      open={open}
      width={720}
      title={editing ? 'Modifier le connecteur' : 'Nouveau connecteur'}
      okText={editing ? 'Enregistrer' : 'Créer le connecteur'}
      cancelText="Annuler"
      confirmLoading={saving}
      onCancel={() => {
        form.resetFields();
        onClose();
      }}
      onOk={() => form.submit()}
      destroyOnHidden
      forceRender
    >
      <Form form={form} layout="vertical" onFinish={submit} requiredMark={requiredMark}>
        <Form.Item
          name="label"
          label="Libellé"
          rules={[{ required: true, whitespace: true, message: 'Saisissez un libellé' }]}
        >
          <Input maxLength={200} autoFocus />
        </Form.Item>

        <Form.Item
          name="connectorType"
          label="Type de source"
          rules={[{ required: true, message: 'Choisissez un type de source' }]}
          extra={
            editing ? 'Le type ne peut pas être modifié après la création.' : info?.description
          }
        >
          <Select
            disabled={editing}
            onChange={onTypeChange}
            options={types.map((t) => ({ value: t.type, label: t.label }))}
            placeholder="Choisir un type"
          />
        </Form.Item>

        {isWa ? (
          <Typography.Paragraph type="secondary">
            Mode : {GED_SOURCE_MODE_LABELS[GedSourceMode.Copie]} (imposé pour ce type).{' '}
            {MODE_HELP[GedSourceMode.Copie]}
          </Typography.Paragraph>
        ) : (
          <>
            <Form.Item
              name="mode"
              label="Mode"
              rules={[{ required: true, message: 'Choisissez un mode' }]}
            >
              <Radio.Group>
                <Space direction="vertical">
                  {ALL_MODES.filter((m) => modes.includes(m)).map((m) => (
                    <Radio key={m} value={m}>
                      {GED_SOURCE_MODE_LABELS[m]}
                    </Radio>
                  ))}
                </Space>
              </Radio.Group>
            </Form.Item>
            {mode !== undefined && (
              <Typography.Paragraph type="secondary">{MODE_HELP[mode]}</Typography.Paragraph>
            )}
          </>
        )}

        {isWa && (
          <WhatsappFormSection
            editing={editing}
            hasCredentials={!!connector?.hasCredentials}
            replaceSecrets={replaceWaSecrets}
          />
        )}

        {!isWa && info && info.configFields.length > 0 && (
          <>
            <Divider orientation="left" plain>
              Configuration
            </Divider>
            {info.configFields.map((f) => (
              <DynamicField key={f.name} group="config" field={f} required={f.required} />
            ))}
          </>
        )}

        {oauthInfo && (
          <Alert
            type="info"
            showIcon
            style={{ marginBottom: spacing.lg }}
            message="Après l’enregistrement, utilisez le bouton « Autoriser » pour relier le compte."
            description={oauthScopesHelp(oauthInfo)}
          />
        )}

        {!isWa && info && credentialFields.length > 0 && (
          <>
            <Divider orientation="left" plain>
              Identifiants
            </Divider>
            {keptCredentials && (
              <Alert
                type="info"
                showIcon
                style={{ marginBottom: spacing.lg }}
                message="Identifiants enregistrés — laisser vide pour conserver"
                description="Si vous en saisissez, ils remplacent la totalité des identifiants actuels."
                action={
                  <Button size="small" danger onClick={() => setClearCredentials(true)}>
                    Effacer les identifiants
                  </Button>
                }
              />
            )}
            {editing && connector?.hasCredentials && clearCredentials && (
              <Alert
                type="warning"
                showIcon
                style={{ marginBottom: spacing.lg }}
                message="Les identifiants seront effacés à l’enregistrement."
                action={
                  <Button size="small" onClick={() => setClearCredentials(false)}>
                    Annuler
                  </Button>
                }
              />
            )}
            {credentialFields.map((f) => (
              <DynamicField
                key={f.name}
                group="credentials"
                field={f}
                required={f.required && !keptCredentials}
                extraRules={wholeSetRule(f)}
              />
            ))}
          </>
        )}

        <Divider orientation="left" plain>
          {isWa ? 'Destination' : 'Planification et destination'}
        </Divider>
        {!isWa && (
          <Form.Item name="intervalKind" label="Synchronisation">
            <Radio.Group>
              <Radio value="manual">Manuelle</Radio>
              <Radio value="every">Toutes les N minutes</Radio>
            </Radio.Group>
          </Form.Item>
        )}
        {!isWa && intervalKind === 'every' && (
          <Form.Item
            name="syncIntervalMinutes"
            label="Intervalle (minutes)"
            rules={[
              { required: true, message: 'Indiquez un intervalle' },
              {
                type: 'number',
                min: SYNC_MIN,
                max: SYNC_MAX,
                message: `Entre ${SYNC_MIN} minutes et ${SYNC_MAX} minutes (7 jours)`,
              },
            ]}
          >
            <InputNumber min={SYNC_MIN} max={SYNC_MAX} precision={0} style={{ width: '100%' }} />
          </Form.Item>
        )}
        <Form.Item
          name="targetDossierId"
          label="Dossier de destination"
          extra={
            dossiers.failed ? (
              <LookupRetry subject="La liste des dossiers" onRetry={dossiers.reload} />
            ) : dossiers.loaded ? (
              'Laissez vide pour utiliser le rangement par défaut.'
            ) : (
              'Laissez vide pour utiliser le rangement par défaut. Le numéro d’un dossier figure dans l’écran Dossiers, rubrique Paramétrage Archives.'
            )
          }
        >
          {dossiers.loaded ? (
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder="Choisir un dossier"
              options={
                targetDossierId && !dossiers.options.some((o) => o.value === targetDossierId)
                  ? [
                      { value: targetDossierId, label: `Dossier n° ${targetDossierId}` },
                      ...dossiers.options,
                    ]
                  : dossiers.options
              }
            />
          ) : (
            <InputNumber
              min={1}
              precision={0}
              style={{ width: '100%' }}
              placeholder="Numéro du dossier"
            />
          )}
        </Form.Item>

        {!isWa && (
          <>
            <Divider orientation="left" plain>
              Droits d&apos;origine
            </Divider>
            <Alert
              type="info"
              showIcon
              message={RIGHTS_HELP}
              style={{ marginBottom: spacing.lg }}
            />
            <Typography.Text strong id="principal-map-label">
              Correspondance « adresse ou compte de la source → groupe DocuPro »
            </Typography.Text>
            <Typography.Paragraph type="secondary" style={{ margin: `${spacing.xs}px 0 0` }}>
              Pour chaque adresse ou compte de la source (son « principal »), choisissez le groupe
              DocuPro qui pourra consulter les documents importés.
            </Typography.Paragraph>
            <Form.List name="principalMap">
              {(fields, { add, remove }) => (
                <div
                  role="group"
                  aria-labelledby="principal-map-label"
                  style={{ marginTop: spacing.sm }}
                >
                  {fields.map((field, index) => (
                    <div
                      key={field.key}
                      style={{
                        display: 'flex',
                        gap: spacing.sm,
                        alignItems: 'flex-start',
                        flexWrap: 'wrap',
                      }}
                    >
                      <Form.Item
                        name={[field.name, 'principal']}
                        label={index === 0 ? 'Adresse ou compte de la source (principal)' : undefined}
                        rules={[
                          {
                            required: true,
                            whitespace: true,
                            message: 'Renseignez l’adresse ou le compte de la source',
                          },
                        ]}
                        style={{ flex: '2 1 200px', marginBottom: spacing.sm }}
                      >
                        <Input
                          aria-label={`Adresse ou compte de la source ${index + 1}`}
                          placeholder="ex. compta@exemple.fr"
                          maxLength={300}
                        />
                      </Form.Item>
                      <Form.Item
                        name={[field.name, 'userGroupId']}
                        label={index === 0 ? 'Groupe DocuPro' : undefined}
                        rules={[{ required: true, message: 'Choisissez un groupe' }]}
                        style={{ flex: '1 1 140px', marginBottom: spacing.sm }}
                      >
                        {groups.loaded ? (
                          <Select
                            showSearch
                            optionFilterProp="label"
                            aria-label={`Groupe DocuPro de la correspondance ${index + 1}`}
                            placeholder="Choisir un groupe"
                            options={groups.options}
                          />
                        ) : (
                          <InputNumber
                            aria-label={`Identifiant du groupe DocuPro de la correspondance ${index + 1}`}
                            placeholder="Numéro du groupe"
                            min={1}
                            precision={0}
                            style={{ width: '100%' }}
                          />
                        )}
                      </Form.Item>
                      <Form.Item
                        label={index === 0 ? ' ' : undefined}
                        style={{ marginBottom: spacing.sm }}
                      >
                        <Button
                          type="text"
                          danger
                          aria-label="Supprimer cette correspondance"
                          icon={<Remove size={iconDefaults.size} />}
                          onClick={() => remove(field.name)}
                        />
                      </Form.Item>
                    </div>
                  ))}
                  {groups.failed && (
                    <div style={{ marginBottom: spacing.sm }}>
                      <LookupRetry subject="La liste des groupes" onRetry={groups.reload} />
                    </div>
                  )}
                  <Button
                    type="dashed"
                    icon={<Add size={iconDefaults.size} />}
                    onClick={() => add({ principal: '', userGroupId: null })}
                  >
                    Ajouter une correspondance
                  </Button>
                </div>
              )}
            </Form.List>
            <Form.Item
              name="fallbackGroups"
              label="Groupes de repli"
              style={{ marginTop: spacing.lg }}
              extra={
                groups.failed ? (
                  <LookupRetry subject="La liste des groupes" onRetry={groups.reload} />
                ) : groups.loaded ? (
                  'Groupes qui voient un document sans correspondance. Vide : votre propre groupe sera utilisé.'
                ) : (
                  'Numéros de groupes séparés par des virgules. Vide : votre propre groupe sera utilisé.'
                )
              }
              rules={[
                {
                  validator: async (_, value: string | undefined) => {
                    if (hasInvalidIds(value)) {
                      throw new Error('Saisissez uniquement des numéros de groupe positifs, séparés par des virgules');
                    }
                  },
                },
              ]}
            >
              <FallbackGroupsInput groups={groups} />
            </Form.Item>
          </>
        )}
      </Form>
    </Modal>
  );
}
