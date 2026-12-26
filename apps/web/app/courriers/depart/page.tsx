'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  App,
  Card,
  Col,
  DatePicker,
  Divider,
  Form,
  Input,
  Row,
  Select,
  Space,
  Button,
  Typography,
  Upload,
} from 'antd';
import type { Dayjs } from 'dayjs';
import { PageHeader } from '../../components/PageHeader';
import { LoadFailure } from '../../components/LoadFailure';
import { useConfirm, useNotify } from '../../components/feedback';
import { FormSection } from '../../components/FormSection';
import { icons } from '../../theme/icons';
import { useT } from '../../i18n/LocaleProvider';
import {
  createDepart,
  listExternalEntities,
  listMailDepartTypes,
  listMailsByExternalEntity,
  nextDepartReference,
  uploadScannedDocument,
  type MailLinkOption,
} from '../../lib/courriers';

/**
 * Largeur maximale de la colonne de saisie : au-delà, la ligne devient trop longue à parcourir
 * entre son libellé et sa fin. La grille étant à deux colonnes, le bloc vaut deux fois cette
 * largeur plus la gouttière.
 */
const FIELD_COL_MAX = 640;
const CONTENT_MAX_WIDTH = FIELD_COL_MAX * 2 + 16;

/**
 * L'émetteur n'est plus saisi : le back retient le rédacteur du Départ (acteur courant). Référence,
 * confidentialité et description ne sont plus proposées à la création — champs facultatifs côté API.
 */
interface DepartForm {
  title: string;
  date: Dayjs;
  mailDepartTypeId?: number;
  nReference?: string;
  externalEntityId?: number;
  parentMailId?: number;
}

export default function DepartPage() {
  const { t, format } = useT();
  const { message } = App.useApp();
  const notify = useNotify();
  const { confirm } = useConfirm();
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm<DepartForm>();

  const [entities, setEntities] = useState<Array<{ externalEntityId: number; label: string }>>([]);
  const [departTypes, setDepartTypes] = useState<
    Array<{ mailDepartTypeId: number; label: string }>
  >([]);
  const [linkables, setLinkables] = useState<MailLinkOption[]>([]);
  const [linkablesLoading, setLinkablesLoading] = useState(false);
  // Échec de lecture d'une liste de choix : dit à l'écran (jamais une liste vide muette) et relançable.
  const [lookupsFailed, setLookupsFailed] = useState(false);
  const [linkablesFailed, setLinkablesFailed] = useState(false);
  const [linkablesReload, setLinkablesReload] = useState(0);
  const [file, setFile] = useState<File | null>(null);
  // Scan déjà déposé pour ce fichier : un nouvel essai après un échec de création ne le redépose pas.
  const uploadedRef = useRef<{ file: File; scannedDocumentId: number } | null>(null);

  // « Lié au courrier » n'a de sens qu'une fois le correspondant connu : la liste est celle de SES
  // courriers, rechargée à chaque changement de destinataire externe.
  const externalEntityId = Form.useWatch('externalEntityId', form);

  const loadLookups = useCallback(async () => {
    const [e, t] = await Promise.allSettled([listExternalEntities(), listMailDepartTypes()]);
    if (e.status === 'fulfilled') setEntities(e.value);
    if (t.status === 'fulfilled') setDepartTypes(t.value);
    setLookupsFailed(e.status === 'rejected' || t.status === 'rejected');
  }, []);

  useEffect(() => {
    void loadLookups();
  }, [loadLookups]);

  useEffect(() => {
    if (externalEntityId == null) {
      setLinkables([]);
      return;
    }
    // Course entre deux changements rapides de correspondant : seule la dernière réponse compte,
    // sinon une requête lente écraserait la liste du correspondant réellement sélectionné.
    let cancelled = false;
    setLinkablesLoading(true);
    setLinkablesFailed(false);
    void (async () => {
      try {
        const rows = await listMailsByExternalEntity(externalEntityId);
        if (cancelled) return;
        setLinkables(rows);
      } catch {
        if (cancelled) return;
        setLinkables([]);
        setLinkablesFailed(true);
      }
      setLinkablesLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [externalEntityId, linkablesReload]);

  const linkableOptions = useMemo(
    () =>
      linkables.map((m) => ({
        value: m.mailId,
        label: `${m.nReference ?? `#${m.mailId}`} — ${m.title} (${m.date ? format.date(m.date) : '—'})`,
      })),
    [linkables, format],
  );

  /**
   * Le type de départ pilote la numérotation PAR TYPE (§19) : on propose le prochain n°.
   *
   * `setFields` sans clés errors/warnings, et non `setFieldValue` : ce dernier réassigne au champ
   * deux tableaux d'erreurs FRAIS, ce qui déclenche le faux positif « There may be circular
   * references » d'antd (le détecteur de cycles de rc-util confond la constante partagée
   * EMPTY_ERRORS, visée deux fois par la meta précédente, avec une vraie référence circulaire).
   */
  const onTypeChange = async (typeId: number | undefined) => {
    if (typeId == null) return;
    try {
      const ref = await nextDepartReference(typeId);
      form.setFields([{ name: 'nReference', value: ref.nReference }]);
    } catch {
      notify.warning(t('Le prochain n° n’a pas pu être proposé : il sera généré à la création.'));
    }
  };

  /** Dépose le PDF puis crée le départ ; lève l'erreur à l'appelant (qui la dit en français). */
  const createFrom = async (v: DepartForm) => {
    // Le PDF entre par la file §07, seule porte d'entrée d'un binaire dans le flux courrier :
    // on dépose d'abord, puis la création promeut le scan en document GED et le marque traité.
    let scannedDocumentId: number | undefined;
    if (file) {
      const already = uploadedRef.current;
      if (already?.file === file) {
        scannedDocumentId = already.scannedDocumentId;
      } else {
        const scan = await uploadScannedDocument(file);
        scannedDocumentId = scan.mailScannedDocumentId;
        uploadedRef.current = { file, scannedDocumentId };
      }
    }

    const created = await createDepart({
      title: v.title.trim(),
      date: v.date.format('YYYY-MM-DD'),
      mailDepartTypeId: v.mailDepartTypeId,
      nReference: v.nReference?.trim() || undefined,
      externalEntityId: v.externalEntityId,
      parentMailId: v.parentMailId,
      scannedDocumentId,
    });
    // `createDepart` ne type pas sa réponse (le serveur renvoie le courrier créé) : lecture prudente.
    const nReference = (created as { nReference?: string | null } | null)?.nReference;
    notify.success(
      nReference
        ? t('Courrier de départ n° {numero} créé.', { numero: nReference })
        : t('Courrier de départ créé.'),
    );
    form.resetFields();
    setFile(null);
    uploadedRef.current = null;
  };

  const submit = async (v: DepartForm) => {
    if (saving) return;
    setSaving(true);
    try {
      await createFrom(v);
    } catch (e) {
      notify.error(e, t('Création impossible'));
    } finally {
      setSaving(false);
    }
  };

  // Un départ lié à un courrier archive ce courrier (donc le clôt) : on le confirme avant. Sans
  // courrier lié, rien d'irréversible : création directe.
  const onFinish = (v: DepartForm) => {
    if (saving) return;
    if (v.parentMailId == null) {
      void submit(v);
      return;
    }
    const linked = linkables.find((m) => m.mailId === v.parentMailId);
    const linkedLabel = linked
      ? `${linked.nReference ?? `#${linked.mailId}`} — ${linked.title}`
      : null;
    confirm({
      title: t('Créer le départ et archiver le courrier lié ?'),
      content: linkedLabel
        ? t('Le courrier lié ({courrier}) sera archivé, donc clos, à la création du départ.', {
            courrier: linkedLabel,
          })
        : t('Le courrier lié sera archivé, donc clos, à la création du départ.'),
      okText: t('Créer le départ'),
      onOk: async () => {
        setSaving(true);
        try {
          await createFrom(v); // en cas d'échec la confirmation reste ouverte et dit l'erreur
        } finally {
          setSaving(false);
        }
      },
    });
  };

  return (
    <div style={{ maxWidth: CONTENT_MAX_WIDTH }}>
      <PageHeader title={t('Courrier de départ')} />

      <Card>
        {lookupsFailed && (
          <LoadFailure
            variant="inline"
            title={t('Les listes de choix (types de départ, destinataires) n’ont pas pu être chargées.')}
            onRetry={loadLookups}
          />
        )}
        <Form<DepartForm> form={form} layout="vertical" onFinish={onFinish}>
          <FormSection first title={t('Identification')}>
            <Row gutter={16}>
              <Col xs={24} md={12}>
                <Form.Item
                  name="title"
                  label={t('Objet du courrier')}
                  // `whitespace` : un objet fait d'espaces est vide pour le serveur — refusé ici,
                  // avant tout dépôt du PDF.
                  rules={[{ required: true, whitespace: true, message: t("L'objet est obligatoire") }]}
                >
                  <Input autoFocus placeholder={t('Ex. Réponse à la demande de subvention')} />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item
                  name="date"
                  label={t('Date du courrier')}
                  rules={[{ required: true, message: t('La date est obligatoire') }]}
                >
                  <DatePicker
                    style={{ width: '100%' }}
                    format="DD/MM/YYYY"
                    placeholder={t('JJ/MM/AAAA')}
                  />
                </Form.Item>
              </Col>

              <Col xs={24} md={12}>
                <Form.Item name="mailDepartTypeId" label={t('Type de courrier départ')}>
                  <Select
                    allowClear
                    showSearch
                    optionFilterProp="label"
                    placeholder={t('Sélectionnez un type…')}
                    notFoundContent={t('Aucun type de courrier départ paramétré')}
                    onChange={(v) => void onTypeChange(v as number | undefined)}
                    options={departTypes.map((t) => ({
                      value: t.mailDepartTypeId,
                      label: t.label,
                    }))}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item
                  name="nReference"
                  label={t('N° de référence')}
                  extra={t('Proposé automatiquement selon le type (numérotation par type).')}
                >
                  <Input className="da-mono" placeholder={t('Généré si vide')} />
                </Form.Item>
              </Col>
            </Row>
          </FormSection>

          <FormSection title={t('Destinataire et courrier lié')}>
            <Row gutter={16}>
              <Col xs={24} md={12}>
                <Form.Item name="externalEntityId" label={t('Destinataire externe')}>
                  <Select
                    allowClear
                    showSearch
                    optionFilterProp="label"
                    placeholder={t('Sélectionnez un correspondant…')}
                    notFoundContent={t('Aucune entité externe enregistrée')}
                    // Le courrier lié appartient au correspondant : changer de correspondant
                    // invalide la sélection précédente, qui pointerait sur le courrier d'un tiers.
                    // `setFields` et non `setFieldValue` — cf. onTypeChange (faux positif antd).
                    onChange={() => form.setFields([{ name: 'parentMailId', value: undefined }])}
                    options={entities.map((e) => ({ value: e.externalEntityId, label: e.label }))}
                  />
                </Form.Item>
              </Col>

              <Col xs={24} md={12}>
                <Form.Item
                  name="parentMailId"
                  label={t('Lié au courrier')}
                  extra={
                    <>
                      {t(
                        'Courriers du destinataire externe sélectionné. Le courrier lié est archivé à la création du départ.',
                      )}
                      {linkablesFailed && (
                        <LoadFailure
                          variant="inline"
                          title={t('Les courriers de ce destinataire n’ont pas pu être chargés.')}
                          onRetry={() => setLinkablesReload((n) => n + 1)}
                        />
                      )}
                    </>
                  }
                >
                  <Select
                    allowClear
                    showSearch
                    optionFilterProp="label"
                    loading={linkablesLoading}
                    disabled={externalEntityId == null}
                    placeholder={
                      externalEntityId == null
                        ? t('Choisissez d’abord un destinataire externe…')
                        : '—'
                    }
                    notFoundContent={
                      linkablesLoading
                        ? t('Chargement…')
                        : t('Aucun courrier enregistré pour ce correspondant')
                    }
                    options={linkableOptions}
                  />
                </Form.Item>
              </Col>
            </Row>
          </FormSection>

          <FormSection title={t('Pièce jointe')}>
            <Row gutter={16}>
              <Col xs={24} md={12}>
                <Form.Item label={t('Courrier à envoyer (PDF, facultatif)')}>
                  {/* AntD ne gère aucune liste (`LIST_IGNORE` systématique) : le fichier retenu est
                      notre seul état, et un nouveau dépôt remplace simplement le précédent. Le File
                      reste hors du store du Form, que rc-field-form clone en profondeur. */}
                  <Upload.Dragger
                    accept=".pdf"
                    showUploadList={false}
                    beforeUpload={(f) => {
                      if (f.name.toLowerCase().endsWith('.pdf')) setFile(f);
                      else message.error(t('Seuls les fichiers PDF sont acceptés.'));
                      return Upload.LIST_IGNORE;
                    }}
                  >
                    <Space>
                      {/* La zone de dépôt est déjà un bouton : aucun contrôle à l’intérieur. */}
                      <icons.upload size={16} />
                      <Typography.Text strong>{t('Parcourir')}</Typography.Text>
                      <span>{t('ou déposez le fichier ici')}</span>
                    </Space>
                  </Upload.Dragger>
                  {file && (
                    <Space style={{ marginTop: 8 }}>
                      <icons.document size={14} />
                      <span>{file.name}</span>
                      <Button type="link" onClick={() => setFile(null)}>
                        {t('Retirer')}
                      </Button>
                    </Space>
                  )}
                </Form.Item>
              </Col>
            </Row>
          </FormSection>

          <Divider style={{ marginTop: 8 }} />
          <Space>
            <Button
              type="primary"
              htmlType="submit"
              loading={saving}
              icon={<icons.add size={16} />}
            >
              {t('Créer le courrier de départ')}
            </Button>
            <Button
              onClick={() => {
                form.resetFields();
                setFile(null);
              }}
            >
              {t('Réinitialiser')}
            </Button>
          </Space>
        </Form>
      </Card>
    </div>
  );
}
