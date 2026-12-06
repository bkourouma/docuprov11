'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button, Card, Col, Form, Input, Row, Space, Typography, Upload } from 'antd';
import type { UploadProps } from 'antd';
// Le VRAI gabarit, pas une réplique : une copie dans l'écran dériverait au premier
// changement du modèle d'e-mail. Import direct du module compilé (le paquet n'a pas
// de carte `exports`), qui est pur — il n'entraîne pas `nodemailer` dans le bundle.
import { renderNotificationEmail } from '@archivage/mailer/dist/template';
import { PageHeader } from '../../../components/PageHeader';
import { useConfirm, useFeedback, useNotify } from '../../../components/feedback';
import { LoadFailure } from '../../../components/LoadFailure';
import { StateMark } from '../../../components/StateMark';
import { CardsSkeleton } from '../../../components/skeletons';
import { useLeaveGuard } from '../../../lib/useLeaveGuard';
import { colors, fontSize, radii } from '../../../theme/tokens';
import {
  deleteEmailLogo,
  emailLogoPreviewUrl,
  emailSettingsState,
  getEmailTemplate,
  mergeLogoOnly,
  saveEmailTemplate,
  uploadEmailLogo,
  type EmailTemplatePayload,
  type EmailTemplateSetting,
} from '../../../lib/parametres';

/**
 * Les champs du formulaire correspondent un pour un à la charge utile. AntD rend un champ vidé sous
 * la forme `''` : l'API le normalise en `null` (« non renseigné »), donc rien à convertir ici.
 */
type FormValues = Record<keyof EmailTemplatePayload, string | undefined>;

const ACCEPTED = '.png,.jpg,.jpeg,.gif,.webp';

/** Vide ⟹ `null`, pour dire explicitement « efface ce champ » plutôt que « ne le touche pas ». */
const norm = (v: string | undefined): string | null => {
  const t = v?.trim();
  return t ? t : null;
};

/**
 * L'API peut être adressée en relatif (`/api`, via le proxy Next) : l'iframe d'aperçu
 * est rendue depuis `srcDoc`, sans origine, et ne saurait pas résoudre un tel chemin.
 */
const absolutise = (url: string): string =>
  url.startsWith('http') || typeof window === 'undefined'
    ? url
    : `${window.location.origin}${url.startsWith('/') ? '' : '/'}${url}`;

/**
 * Notification d'exemple de l'aperçu — fictive et reconnaissable comme telle. Elle
 * exerce toutes les zones du gabarit (civilité, tableau de détails, valeur mise en
 * évidence, bouton d'action, note de pied) pour que le réglage se juge sur un cas
 * complet, pas sur un e-mail vide.
 */
const EXEMPLE_NOTIFICATION = {
  title: 'Courrier imputé',
  body: 'Un courrier vous a été imputé pour traitement.',
  recipientName: 'Awa Koné',
  severity: 'info' as const,
  details: [
    { label: 'N° d’enregistrement', value: 'ARR-2026-000814', strong: true },
    { label: 'Objet', value: 'Demande de subvention' },
    { label: 'Correspondant', value: 'Ministère de la Culture' },
    { label: 'Échéance', value: '31/08/2026', strong: true },
  ],
  actionUrl: 'https://exemple.invalid/courriers/parapheur',
  actionLabel: 'Ouvrir le courrier',
  footerNote: 'Imputé par le bureau d’ordre.',
};

export default function ParametrageEmailPage() {
  const notify = useNotify();
  const router = useRouter();
  const { confirm } = useFeedback();
  const { ask } = useConfirm();
  const [form] = Form.useForm<FormValues>();
  const [setting, setSetting] = useState<EmailTemplateSetting | null>(null);
  const [loading, setLoading] = useState(true);
  // Lecture non réussie : le formulaire reste vide, il ne doit ni s'afficher ni s'enregistrer.
  const [loadFailed, setLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  // Change à chaque remplacement du logo : la route publique est mise en cache une heure, sans quoi
  // l'aperçu continuerait d'afficher l'ancienne image.
  const [logoVersion, setLogoVersion] = useState(0);
  // Le bouton « Enregistrer » vit dans l'en-tête de page, loin des champs : sans repère, on quitte
  // l'écran en croyant avoir enregistré. Suivi de la saisie via `isFieldsTouched`.
  const [dirty, setDirty] = useState(false);

  const apply = useCallback(
    (row: EmailTemplateSetting) => {
      setSetting(row);
      form.setFieldsValue({
        orgName: row.orgName ?? '',
        contactEmail: row.contactEmail ?? '',
        websiteUrl: row.websiteUrl ?? '',
      });
      // Les valeurs affichées redeviennent celles du serveur : plus rien n'est en attente.
      setDirty(false);
    },
    [form],
  );

  const load = useCallback(async () => {
    setLoading(true);
    try {
      // « Pas encore de réglages » n'est pas une erreur : l'API répond 200 avec des champs à `null`.
      apply(await getEmailTemplate());
      setLoadFailed(false);
    } catch {
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  }, [apply]);

  useEffect(() => {
    void load();
  }, [load]);

  // Garde de sortie : rechargement, fermeture d'onglet ou clic sur un lien interne avec une saisie
  // en attente.
  useLeaveGuard(
    dirty,
    () =>
      ask({
        title: 'Quitter sans enregistrer ?',
        content: 'Les modifications non enregistrées seront perdues.',
        okText: 'Quitter',
      }),
    router.push,
  );

  const state = emailSettingsState({ loading, loadFailed, hasSetting: setting !== null });

  const submit = async (values: FormValues) => {
    // Jamais d'enregistrement de valeurs vides issues d'une lecture non réussie.
    if (state !== 'ready') return;
    setSaving(true);
    try {
      const payload: EmailTemplatePayload = {
        orgName: norm(values.orgName),
        contactEmail: norm(values.contactEmail),
        websiteUrl: norm(values.websiteUrl),
      };
      apply(await saveEmailTemplate(payload));
      notify.success('Paramétrage enregistré');
    } catch (e) {
      notify.error(e, 'Enregistrement impossible.');
    } finally {
      setSaving(false);
    }
  };

  // `beforeUpload` renvoie false : on gère l'envoi nous-mêmes, pour passer par `apiUpload` et son
  // en-tête d'authentification plutôt que par la requête interne d'AntD.
  const uploadProps: UploadProps = {
    accept: ACCEPTED,
    showUploadList: false,
    maxCount: 1,
    beforeUpload: (file) => {
      void (async () => {
        try {
          // Le logo est enregistré tout de suite par l'API : on ne met à jour que lui, sans
          // toucher à la saisie en cours ni au repère « non enregistré ».
          const next = await uploadEmailLogo(file as File);
          setSetting((prev) => mergeLogoOnly(prev, next));
          setLogoVersion((v) => v + 1);
          notify.success('Logo mis à jour');
        } catch (e) {
          notify.error(e, 'Envoi du logo impossible.');
        }
      })();
      return false;
    },
  };

  const removeLogo = () =>
    confirm({
      title: 'Retirer le logo ?',
      content: 'Les e-mails partiront sans logo tant qu’aucun autre ne sera déposé.',
      danger: true,
      okText: 'Retirer',
      onOk: async () => {
        try {
          const next = await deleteEmailLogo();
          setSetting((prev) => mergeLogoOnly(prev, next));
          setLogoVersion((v) => v + 1);
          notify.success('Logo retiré');
        } catch (e) {
          notify.error(e, 'Retrait du logo impossible.');
        }
      },
    });

  const hasLocalLogo = !!setting?.logoFileName;

  // Aperçu tenu à jour à la frappe : c'est tout l'intérêt, on réglait jusqu'ici à l'aveugle.
  const orgName = Form.useWatch('orgName', form);
  const contactEmail = Form.useWatch('contactEmail', form);
  const websiteUrl = Form.useWatch('websiteUrl', form);

  const previewHtml = useMemo(
    () =>
      renderNotificationEmail(EXEMPLE_NOTIFICATION, {
        orgName: norm(orgName),
        // Le vrai envoi embarque le logo en pièce jointe (CID) ; ici il faut une URL
        // ABSOLUE : le document de l'iframe n'a pas d'origine pour résoudre un chemin.
        logoUrl: hasLocalLogo ? absolutise(emailLogoPreviewUrl(logoVersion)) : null,
        contactEmail: norm(contactEmail),
        websiteUrl: norm(websiteUrl),
      }),
    [orgName, contactEmail, websiteUrl, hasLocalLogo, logoVersion],
  );

  return (
    <>
      <PageHeader
        icon="mail"
        title="Paramétrage e-mail"
        breadcrumb={[{ label: 'Administration' }, { label: 'Paramétrage e-mail' }]}
        actions={
          <Space size={8}>
            {/* Marque d'état sans fond plein : la mention se voit depuis les champs, à l'autre
                bout de l'écran, sans étiquette blanche sur ambre. */}
            {dirty && <StateMark tone="warning">Modifications non enregistrées</StateMark>}
            {/* Absent après un échec de lecture : rien à enregistrer tant que les valeurs
                du serveur ne sont pas lues. */}
            {state !== 'failed' && (
              <Button
                type="primary"
                loading={saving}
                disabled={state !== 'ready'}
                onClick={() => void form.submit()}
              >
                Enregistrer
              </Button>
            )}
          </Space>
        }
      />

      {state === 'loading' && <CardsSkeleton count={2} />}
      {state === 'failed' && <LoadFailure title="Le chargement du paramétrage a échoué" onRetry={load} />}

      <Form<FormValues>
        form={form}
        layout="vertical"
        // Le formulaire reste monté (l'instance doit rester reliée) mais n'apparaît qu'une fois
        // les valeurs du serveur lues.
        style={state === 'ready' ? undefined : { display: 'none' }}
        disabled={loading}
        onFieldsChange={() => setDirty(form.isFieldsTouched())}
        onFinish={(v) => void submit(v)}
      >
        <Row gutter={[16, 16]}>
          <Col xs={24} lg={14}>
            <Card title="Identité" style={{ marginBottom: 16 }}>
              <Form.Item name="orgName" label="Nom de l’organisation">
                <Input placeholder="Ex. Direction générale" maxLength={200} />
              </Form.Item>
            </Card>

            <Card title="Coordonnées">
              <Row gutter={16}>
                <Col xs={24} md={12}>
                  <Form.Item
                    name="contactEmail"
                    label="E-mail de contact"
                    rules={[{ type: 'email', message: 'Adresse e-mail invalide' }]}
                  >
                    <Input placeholder="contact@exemple.ci" maxLength={200} />
                  </Form.Item>
                </Col>
                <Col xs={24} md={12}>
                  <Form.Item
                    name="websiteUrl"
                    label="Site web"
                    rules={[{ type: 'url', message: 'URL absolue attendue (https://…)' }]}
                  >
                    <Input placeholder="https://exemple.ci" maxLength={300} />
                  </Form.Item>
                </Col>
              </Row>
            </Card>
          </Col>

          <Col xs={24} lg={10}>
            <Card title="Logo">
              <Space direction="vertical" size={12} style={{ width: '100%' }}>
                <div
                  style={{
                    display: 'grid',
                    placeItems: 'center',
                    minHeight: 110,
                    padding: 16,
                    // Surface de dépôt = carte, teintes prises au thème.
                    borderRadius: radii.card,
                    border: `1px dashed var(--ant-color-border, ${colors.border})`,
                    background: `var(--ant-color-fill-quaternary, ${colors.bgLayout})`,
                  }}
                >
                  {hasLocalLogo ? (
                    // `<img>` et non `next/image` : la source est un endpoint de l'API, servi
                    // sous un jeton de version pour casser le cache après un dépôt. L'optimiseur
                    // exigerait de déclarer cet hôte en `remotePatterns` et remettrait sa propre
                    // couche de cache entre le dépôt et l'aperçu — l'inverse du but recherché.
                    <img
                      src={emailLogoPreviewUrl(logoVersion)}
                      alt="Logo des e-mails"
                      style={{ maxHeight: 72, maxWidth: '100%' }}
                    />
                  ) : (
                    <Typography.Text type="secondary">Aucun logo déposé</Typography.Text>
                  )}
                </div>

                <Space wrap>
                  <Upload {...uploadProps}>
                    <Button>{hasLocalLogo ? 'Remplacer' : 'Déposer un logo'}</Button>
                  </Upload>
                  {hasLocalLogo && (
                    <Button danger onClick={removeLogo}>
                      Retirer
                    </Button>
                  )}
                </Space>
              </Space>
            </Card>
          </Col>
        </Row>
      </Form>

      <Card
        title="Aperçu de l’e-mail"
        style={{ marginTop: 16, ...(state === 'ready' ? {} : { display: 'none' }) }}
        extra={
          <Typography.Text type="secondary" style={{ fontSize: fontSize.xs }}>
            Notification d’exemple — rendu réel du gabarit
          </Typography.Text>
        }
      >
        <Typography.Paragraph type="secondary">
          Les valeurs saisies ci-dessus apparaissent immédiatement. Le rendu final dépend du client
          de messagerie du destinataire (Outlook, Gmail…), qui applique ses propres règles
          d’affichage.
        </Typography.Paragraph>
        {/* iframe et non `dangerouslySetInnerHTML` : le gabarit porte ses propres styles,
            calibrés pour les clients mail. Injecté dans la page, il en hériterait la
            typographie et contaminerait l'application avec ses règles — l'aperçu ne
            montrerait plus ce qui part réellement. */}
        <iframe
          title="Aperçu de l’e-mail de notification"
          srcDoc={previewHtml}
          sandbox=""
          style={{
            width: '100%',
            height: 620,
            border: `1px solid var(--ant-color-border, ${colors.border})`,
            borderRadius: radii.card,
            background: 'var(--ant-color-bg-container)',
          }}
        />
      </Card>
    </>
  );
}
