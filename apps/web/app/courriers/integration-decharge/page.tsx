'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  App,
  Button,
  Card,
  Col,
  Divider,
  Form,
  Popconfirm,
  Row,
  Select,
  Space,
  Typography,
  Upload,
} from 'antd';
import { PageHeader } from '../../components/PageHeader';
import { LoadFailure } from '../../components/LoadFailure';
import { AccessDenied } from '../../components/AccessDenied';
import { ApiError } from '../../lib/api';
import { useNotify } from '../../components/feedback';
import { FormSection } from '../../components/FormSection';
import { icons } from '../../theme/icons';
import { useT } from '../../i18n/LocaleProvider';
import {
  integrateDecharge,
  listDechargesEnAttente,
  uploadScannedDocument,
  type DechargeEnAttente,
} from '../../lib/courriers';

/**
 * Largeur maximale de la colonne de saisie : au-delà, la ligne devient trop longue à parcourir
 * entre son libellé et sa fin. L'écran n'a qu'une colonne, il s'y tient donc en entier.
 */
const CONTENT_MAX_WIDTH = 640;

interface DechargeForm {
  mailId: number;
  /**
   * Champ MIROIR de la zone de dépôt : le File lui-même reste dans l'état React (rc-field-form
   * clone ses valeurs en profondeur), seul son nom entre dans le store — assez pour porter la
   * règle « obligatoire » et afficher son erreur sous le champ.
   */
  fileName?: string;
}

/** Option de la liste des départs en attente : le n° est isolé pour être rendu en chasse fixe. */
interface DechargeOption {
  value: number;
  /** Libellé recherché, et affiché une fois le courrier choisi. */
  label: string;
  nReference: string | null;
  rest: string;
}

/**
 * Intégration décharge (§13) : on rattache à un courrier de DÉPART déjà envoyé la preuve scannée de
 * sa remise (accusé de réception signé). Le back marque la pièce `decharge = true`, passe le
 * courrier en Déchargé puis l'archive — c'est ce qui clôt le courrier.
 *
 * La liste ne propose que les départs SANS pièce de décharge : un courrier en sort dès qu'il en a
 * une, et n'y revient jamais.
 */
export default function IntegrationDechargePage() {
  const { t, format } = useT();
  const { message } = App.useApp();
  const notify = useNotify();
  const [form] = Form.useForm<DechargeForm>();
  const [saving, setSaving] = useState(false);

  const [mails, setMails] = useState<DechargeEnAttente[]>([]);
  const [loading, setLoading] = useState(false);
  // Échec de lecture de la liste : dit à l'écran, distinct de « aucun courrier en attente ».
  const [loadFailed, setLoadFailed] = useState(false);
  // Refus d'accès (403) : dit comme tel, sans « Réessayer ».
  const [forbidden, setForbidden] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  // Valeurs validées en attente de confirmation : l'archivage étant définitif, la confirmation
  // n'a de sens qu'une fois le formulaire valide — sinon l'agent confirmerait avant de découvrir
  // qu'il manque une pièce.
  const [pending, setPending] = useState<DechargeForm | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setMails(await listDechargesEnAttente());
      setLoadFailed(false);
      setForbidden(false);
    } catch (e) {
      setLoadFailed(true);
      setForbidden(e instanceof ApiError && e.status === 403);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // N° en tête — c'est par lui que le bureau d'ordre désigne un courrier —, puis objet,
  // correspondant et date, comme le libellé de la source.
  const options = useMemo<DechargeOption[]>(
    () =>
      mails.map((m) => {
        const nReference = m.nReference ? t('n° {numero}', { numero: m.nReference }) : null;
        const rest = [m.title, m.externalEntity?.label, m.date ? format.date(m.date) : '—']
          .filter(Boolean)
          .join(' — ');
        return {
          value: m.mailId,
          label: [nReference, rest].filter(Boolean).join(' — '),
          nReference,
          rest,
        };
      }),
    [mails, t, format],
  );

  const submit = async (v: DechargeForm) => {
    // Le fichier vit hors du store : la règle du champ miroir a déjà tranché, cette garde ne
    // couvre qu'une désynchronisation.
    if (!file) return;
    setSaving(true);
    try {
      // Le PDF entre par la file §07, seule porte d'entrée d'un binaire dans le flux courrier :
      // le back le promeut ensuite en document GED et le marque traité.
      const { mailScannedDocumentId } = await uploadScannedDocument(file);
      await integrateDecharge(v.mailId, { scannedDocumentId: mailScannedDocumentId });
      message.success(t('Décharge intégrée : courrier déchargé et archivé.'));
      form.resetFields();
      setFile(null);
      await load(); // le courrier vient de quitter la liste
    } catch (e) {
      notify.error(e, t('Intégration impossible'));
    } finally {
      setSaving(false);
      setPending(null);
    }
  };

  // Liste refusée : l'écran n'a rien à proposer, aucun formulaire.
  if (forbidden) {
    return (
      <div style={{ maxWidth: CONTENT_MAX_WIDTH }}>
        <PageHeader title={t('Intégration décharge')} />
        <Card>
          <AccessDenied />
        </Card>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: CONTENT_MAX_WIDTH }}>
      <PageHeader title={t('Intégration décharge')} />

      <Card>
        <Form<DechargeForm> form={form} layout="vertical" onFinish={(v) => setPending(v)}>
          <FormSection first title={t('Courrier concerné')}>
            {loadFailed && (
              <LoadFailure
                variant="inline"
                title={t('La liste des courriers de départ n’a pas pu être chargée.')}
                onRetry={load}
              />
            )}
            <Row gutter={16}>
              <Col xs={24}>
                <Form.Item
                  name="mailId"
                  label={t('Courrier')}
                  rules={[{ required: true, message: t('Le courrier est obligatoire') }]}
                  extra={t(
                    "Courriers de départ dont la décharge signée n'a pas encore été intégrée.",
                  )}
                >
                  <Select
                    autoFocus
                    showSearch
                    optionFilterProp="label"
                    loading={loading}
                    placeholder={t('Sélectionnez le courrier de départ…')}
                    notFoundContent={
                      loading
                        ? t('Chargement…')
                        : loadFailed
                          ? t('La liste n’a pas pu être chargée')
                          : t('Aucun courrier de départ en attente de décharge')
                    }
                    options={options}
                    optionRender={(o) => {
                      const d = o.data as DechargeOption;
                      return (
                        <span>
                          {d.nReference && (
                            <>
                              <span className="da-mono">{d.nReference}</span>
                              {' — '}
                            </>
                          )}
                          {d.rest}
                        </span>
                      );
                    }}
                  />
                </Form.Item>
              </Col>
            </Row>
          </FormSection>

          <FormSection title={t('Décharge signée')}>
            <Row gutter={16}>
              <Col xs={24}>
                <Form.Item
                  name="fileName"
                  label={t('Décharge signée (PDF)')}
                  rules={[
                    {
                      required: true,
                      message: t('Le scan de la décharge signée est obligatoire'),
                    },
                  ]}
                  // La zone de dépôt n'est pas un contrôle piloté par le Form : rien ne doit lui
                  // être injecté depuis la valeur du champ miroir.
                  getValueProps={() => ({})}
                  // Le fichier retenu passe par `extra` : un champ nommé ne peut cloner qu'UN
                  // enfant, et le rappel se lit de toute façon sous la zone de dépôt.
                  extra={
                    file ? (
                      <Space>
                        <icons.document size={14} />
                        <span>{file.name}</span>
                        <Button
                          type="link"
                          onClick={() => {
                            setFile(null);
                            form.setFields([{ name: 'fileName', value: undefined }]);
                          }}
                        >
                          {t('Retirer')}
                        </Button>
                      </Space>
                    ) : undefined
                  }
                >
                  {/* AntD ne gère aucune liste (`LIST_IGNORE` systématique) : le fichier retenu est
                      notre seul état, et un nouveau dépôt remplace simplement le précédent. */}
                  <Upload.Dragger
                    accept=".pdf"
                    showUploadList={false}
                    beforeUpload={(f) => {
                      if (f.name.toLowerCase().endsWith('.pdf')) {
                        setFile(f);
                        // `setFields` et non `setFieldValue` : ce dernier réassigne au champ des
                        // tableaux d'erreurs frais et déclenche le faux positif antd
                        // « There may be circular references » (rc-util).
                        form.setFields([{ name: 'fileName', value: f.name, errors: [] }]);
                      } else message.error(t('Seuls les fichiers PDF sont acceptés.'));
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
                </Form.Item>
              </Col>
            </Row>
          </FormSection>

          <Divider style={{ marginTop: 8 }} />
          <Space>
            <Popconfirm
              // Ouverture pilotée par `onFinish` : la confirmation n'apparaît qu'après validation.
              open={pending != null}
              onOpenChange={(open) => {
                if (!open) setPending(null);
              }}
              title={t('Intégrer cette décharge ?')}
              description={t('Le courrier passera en « Déchargé » et sera archivé définitivement.')}
              okText={t('Intégrer')}
              cancelText={t('Annuler')}
              okButtonProps={{ loading: saving }}
              onConfirm={() => {
                if (pending) void submit(pending);
              }}
              onCancel={() => setPending(null)}
            >
              <Button
                type="primary"
                htmlType="submit"
                loading={saving}
                icon={<icons.archive size={16} />}
              >
                {t('Intégrer la décharge')}
              </Button>
            </Popconfirm>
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
