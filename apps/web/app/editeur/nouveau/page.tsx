'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button, Card, Checkbox, Form, Input, Select, Skeleton, Space, Typography, Upload } from 'antd';
import type { UploadFile } from 'antd';
import { PageHeader } from '../../components/PageHeader';
import { AccessDenied } from '../../components/AccessDenied';
import { LoadFailure } from '../../components/LoadFailure';
import { useConfirm, useNotify } from '../../components/feedback';
import { icons } from '../../theme/icons';
import { fontSize, space } from '../../theme/tokens';
import { ApiError } from '../../lib/api';
import { espacesApi, type GedSpaceSummary } from '../../lib/espaces';
import { editeurApi } from '../../lib/editeur';
import { goBackOr } from '../../lib/back-navigation';
import { useLeaveGuard } from '../../lib/useLeaveGuard';
import { useT } from '../../i18n/LocaleProvider';
import {
  GED_DRAFT_EMPTY_TEMPLATE_ID,
  isEmptyTemplate,
  redactionApi,
  type GedDraftTemplatesResponse,
} from '../../lib/redaction';
import { validateImportFile, validateTitle } from './validation';

const { Text } = Typography;

/** Largeur de lecture d'un formulaire d'écran (aucun token de largeur dans le thème). */
const FORM_MAX_WIDTH = 640;

interface FormValues {
  spaceId: number;
  label?: string;
  withImport?: boolean;
  templateId?: string;
}

function NouveauDocumentForm() {
  const { t } = useT();
  const router = useRouter();
  const params = useSearchParams();
  const notify = useNotify();
  const { ask } = useConfirm();
  const [form] = Form.useForm<FormValues>();
  const [spaces, setSpaces] = useState<GedSpaceSummary[] | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [files, setFiles] = useState<UploadFile[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [dirty, setDirty] = useState(false);
  const withImport = Form.useWatch('withImport', form);
  const [catalog, setCatalog] = useState<GedDraftTemplatesResponse | null>(null);
  const [catalogFailed, setCatalogFailed] = useState(false);

  const leave = () => goBackOr(router, '/espaces');
  const confirmLeave = () =>
    ask({
      title: t('Quitter sans enregistrer ?'),
      content: t('Le document n’a pas encore été créé : ce que vous avez saisi sera perdu.'),
      okText: t('Quitter'),
    });
  useLeaveGuard(dirty && !submitting, confirmLeave, (href) => router.push(href));

  const onCancel = async () => {
    if (!dirty || (await confirmLeave())) leave();
  };

  useEffect(() => {
    let alive = true;
    redactionApi
      .listTemplates()
      .then((c) => alive && setCatalog(c))
      .catch(() => alive && setCatalogFailed(true));
    return () => {
      alive = false;
    };
  }, []);

  const preselected = Number(params.get('spaceId'));

  useEffect(() => {
    let alive = true;
    espacesApi
      .list()
      .then((list) => {
        if (!alive) return;
        const active = list.filter((s) => s.isActive);
        setSpaces(active);
        // Pré-sélection : seulement si l'espace existe, est actif et accepte une contribution.
        const pre = active.find((s) => s.gedSpaceId === preselected && s.myAccess !== 0);
        if (pre) form.setFieldValue('spaceId', pre.gedSpaceId);
      })
      .catch((e) => alive && setLoadError(e ?? new Error('load')));
    return () => {
      alive = false;
    };
  }, [form, preselected, reloadKey]);

  const retryLoad = () => {
    setLoadError(null);
    setSpaces(null);
    setReloadKey((k) => k + 1);
  };

  const options = useMemo(
    () =>
      (spaces ?? []).map((s) => ({
        value: s.gedSpaceId,
        // myAccess 0 = Lecture : on ne propose pas ce que le serveur refusera.
        disabled: s.myAccess === 0,
        label: s.myAccess === 0 ? t('{label} (lecture seule)', { label: s.label }) : s.label,
      })),
    [spaces, t],
  );

  const onFinish = async (v: FormValues) => {
    if (submitting) return;
    const file = files[0]?.originFileObj;
    const importError = validateImportFile(!!file, !!v.withImport, t);
    setFileError(importError);
    if (importError) return;
    setSubmitting(true);
    try {
      // Import DOCX et modèle sont exclusifs : l'import l'emporte, le modèle est alors ignoré.
      const tpl = v.withImport || catalogFailed ? GED_DRAFT_EMPTY_TEMPLATE_ID : (v.templateId ?? GED_DRAFT_EMPTY_TEMPLATE_ID);
      const fromTemplate = !v.withImport && !isEmptyTemplate(tpl);
      const created =
        v.withImport && file
          ? await editeurApi.importAsNew(file, v.spaceId, v.label)
          : fromTemplate
            ? await redactionApi.createDocument({ spaceId: v.spaceId, templateId: tpl, label: v.label!.trim() })
            : await editeurApi.createDocument(v.spaceId, v.label!.trim());
      created.warnings.slice(0, 5).forEach((w) => notify.warning(w));
      notify.success(t('Document « {label} » créé', { label: created.label }));
      router.push(fromTemplate ? `/editeur/${created.documentId}?assist=1` : `/editeur/${created.documentId}`);
    } catch (e) {
      notify.error(e, t('Création impossible.'));
      setSubmitting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title={t('Nouveau document')}
        breadcrumb={[{ label: t('Espaces'), href: '/espaces' }, { label: t('Nouveau document') }]}
      />
      <Card style={{ maxWidth: FORM_MAX_WIDTH }}>
        {loadError ? (
          loadError instanceof ApiError && loadError.status === 403 ? (
            <AccessDenied compact />
          ) : (
            <LoadFailure title={t('Le chargement des espaces a échoué')} onRetry={retryLoad} compact />
          )
        ) : spaces === null ? (
          <div aria-busy="true" aria-label={t('Chargement des espaces')}>
            <Skeleton active paragraph={{ rows: 4 }} />
          </div>
        ) : (
          <Form<FormValues>
            form={form}
            layout="vertical"
            requiredMark={(label, { required }) =>
              required ? (
                <>
                  {label}
                  <span aria-hidden style={{ marginInlineStart: space.xs, color: 'var(--ant-color-text-secondary)' }}>
                    *
                  </span>
                </>
              ) : (
                label
              )
            }
            onFinish={onFinish}
            onValuesChange={() => setDirty(true)}
            initialValues={{ templateId: GED_DRAFT_EMPTY_TEMPLATE_ID }}
          >
            <Form.Item
              name="spaceId"
              label={t('Espace')}
              rules={[{ required: true, message: t('Choisissez un espace.') }]}
            >
              <Select
                autoFocus
                options={options}
                placeholder={t('Choisir un espace')}
                showSearch
                optionFilterProp="label"
                notFoundContent={t('Aucun espace disponible')}
              />
            </Form.Item>
            <Form.Item
              name="label"
              label={t('Titre')}
              required={!withImport}
              // Cocher « Importer un DOCX » rend le titre facultatif : l'erreur affichée disparaît.
              dependencies={['withImport']}
              extra={withImport ? t('Facultatif : le nom du fichier est repris.') : undefined}
              rules={[
                {
                  validator: (_, value: string | undefined) => {
                    const error = validateTitle(value, !!withImport, t);
                    return error ? Promise.reject(new Error(error)) : Promise.resolve();
                  },
                },
              ]}
            >
              <Input maxLength={200} placeholder={t('Ex. : Compte rendu du comité')} />
            </Form.Item>
            {catalog && (
              <Form.Item
                name="templateId"
                label={t('Modèle de document')}
                extra={
                  withImport
                    ? t('Indisponible avec l’import DOCX : le contenu vient du fichier.')
                    : t('Un modèle ouvre l’éditeur avec l’assistant de rédaction.')
                }
              >
                <Select
                  disabled={!!withImport}
                  options={catalog.templates.map((t) => ({ value: t.id, label: t.label }))}
                  aria-label={t('Modèle de document')}
                />
              </Form.Item>
            )}
            {catalogFailed && (
              <Text type="secondary" role="status" style={{ display: 'block', marginBottom: space.lg, fontSize: fontSize.xs }}>
                {t('Les modèles ne sont pas disponibles pour le moment : le document sera créé vide.')}
              </Text>
            )}
            <Form.Item name="withImport" valuePropName="checked">
              <Checkbox>{t('Importer un DOCX')}</Checkbox>
            </Form.Item>
            {withImport && (
              <Form.Item
                label={t('Fichier DOCX')}
                required
                validateStatus={fileError ? 'error' : undefined}
                help={fileError ?? undefined}
              >
                <Upload
                  accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  maxCount={1}
                  fileList={files}
                  beforeUpload={() => false}
                  onChange={({ fileList }) => {
                    setFiles(fileList.slice(-1));
                    setFileError(null);
                    setDirty(true);
                  }}
                >
                  <Button icon={<icons.upload size={16} />}>{t('Choisir un fichier')}</Button>
                </Upload>
              </Form.Item>
            )}
            <Space>
              <Button onClick={() => void onCancel()} disabled={submitting}>
                {t('Annuler')}
              </Button>
              <Button type="primary" htmlType="submit" icon={<icons.add size={16} />} loading={submitting}>
                {t('Créer le document')}
              </Button>
            </Space>
            <Text type="secondary" style={{ display: 'block', marginTop: space.md, fontSize: fontSize.xs }}>
              {t('Le document est créé dans l’espace choisi, puis ouvert dans l’éditeur.')}
            </Text>
          </Form>
        )}
      </Card>
    </div>
  );
}

export default function NouveauDocumentPage() {
  // useSearchParams impose une frontière Suspense pour le rendu statique de Next.
  return (
    <Suspense fallback={<Skeleton active paragraph={{ rows: 4 }} />}>
      <NouveauDocumentForm />
    </Suspense>
  );
}
