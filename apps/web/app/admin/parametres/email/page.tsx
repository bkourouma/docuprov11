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
import { getMe } from '../../../lib/auth';
import { useLeaveGuard } from '../../../lib/useLeaveGuard';
import { useT } from '../../../i18n/LocaleProvider';
import type { TFunction } from '../../../i18n/types';
import type { Formatters } from '../../../i18n/format';
import { colors, fontSize, radii } from '../../../theme/tokens';
import {
  deleteEmailLogo,
  emailLogoPreviewUrl,
  emailSettingsState,
  getEmailTemplate,
  mergeLogoOnly,
  saveEmailTemplate,
  uploadEmailLogo,
  WEBSITE_URL_PATTERN,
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
const exempleNotification = (t: TFunction, format: Formatters) => ({
  title: t('Courrier imputé'),
  body: t('Un courrier vous a été imputé pour traitement.'),
  recipientName: 'Awa Koné',
  severity: 'info' as const,
  details: [
    { label: t('N° d’enregistrement'), value: 'ARR-2026-000814', strong: true },
    { label: t('Objet'), value: t('Demande de subvention') },
    { label: t('Correspondant'), value: t('Ministère de la Culture') },
    { label: t('Échéance'), value: format.date(Date.UTC(2026, 7, 31, 12)), strong: true },
  ],
  actionUrl: 'https://exemple.invalid/courriers/parapheur',
  actionLabel: t('Ouvrir le courrier'),
  footerNote: t('Imputé par le bureau d’ordre.'),
});

export default function ParametrageEmailPage() {
  const { t, format } = useT();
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
  // Identifiant court de l'organisation : il désigne le logo à afficher dans l'aperçu.
  const [orgSlug, setOrgSlug] = useState<string | null>(null);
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

  useEffect(() => {
    // Identité illisible : l'écran reste utilisable, sans image d'aperçu.
    getMe()
      .then((me) => setOrgSlug(me.tenant?.slug ?? null))
      .catch(() => setOrgSlug(null));
  }, []);

  // Garde de sortie : rechargement, fermeture d'onglet ou clic sur un lien interne avec une saisie
  // en attente.
  useLeaveGuard(
    dirty,
    () =>
      ask({
        title: t('Quitter sans enregistrer ?'),
        content: t('Les modifications non enregistrées seront perdues.'),
        okText: t('Quitter'),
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
      notify.success(t('Paramétrage enregistré'));
    } catch (e) {
      notify.error(e, t('Enregistrement impossible.'));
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
          notify.success(t('Logo mis à jour'));
        } catch (e) {
          notify.error(e, t('Envoi du logo impossible.'));
        }
      })();
      return false;
    },
  };

  const removeLogo = () =>
    confirm({
      title: t('Retirer le logo ?'),
      content: t('Les e-mails partiront sans logo tant qu’aucun autre ne sera déposé.'),
      danger: true,
      okText: t('Retirer'),
      onOk: async () => {
        try {
          const next = await deleteEmailLogo();
          setSetting((prev) => mergeLogoOnly(prev, next));
          setLogoVersion((v) => v + 1);
          notify.success(t('Logo retiré'));
        } catch (e) {
          notify.error(e, t('Retrait du logo impossible.'));
        }
      },
    });

  const hasLocalLogo = !!setting?.logoFileName;
  const logoUrl = hasLocalLogo ? emailLogoPreviewUrl(orgSlug, logoVersion) : null;

  // Aperçu tenu à jour à la frappe : c'est tout l'intérêt, on réglait jusqu'ici à l'aveugle.
  const orgName = Form.useWatch('orgName', form);
  const contactEmail = Form.useWatch('contactEmail', form);
  const websiteUrl = Form.useWatch('websiteUrl', form);

  const previewHtml = useMemo(
    () =>
      renderNotificationEmail(exempleNotification(t, format), {
        orgName: norm(orgName),
        // Le vrai envoi embarque le logo en pièce jointe (CID) ; ici il faut une URL
        // ABSOLUE : le document de l'iframe n'a pas d'origine pour résoudre un chemin.
        logoUrl: logoUrl ? absolutise(logoUrl) : null,
        contactEmail: norm(contactEmail),
        websiteUrl: norm(websiteUrl),
      }),
    [orgName, contactEmail, websiteUrl, logoUrl, t, format],
  );

  return (
    <>
      <PageHeader
        title={t('Paramétrage e-mail')}
        breadcrumb={[{ label: t('Administration') }, { label: t('Paramétrage e-mail') }]}
        actions={
          <Space size={8}>
            {/* Marque d'état sans fond plein : la mention se voit depuis les champs, à l'autre
                bout de l'écran, sans étiquette blanche sur ambre. */}
            {dirty && <StateMark tone="warning">{t('Modifications non enregistrées')}</StateMark>}
            {/* Absent après un échec de lecture : rien à enregistrer tant que les valeurs
                du serveur ne sont pas lues. */}
            {state !== 'failed' && (
              <Button
                type="primary"
                loading={saving}
                disabled={state !== 'ready'}
                onClick={() => void form.submit()}
              >
                {t('Enregistrer')}
              </Button>
            )}
          </Space>
        }
      />

      {state === 'loading' && <CardsSkeleton count={2} />}
      {state === 'failed' && <LoadFailure title={t('Le chargement du paramétrage a échoué')} onRetry={load} />}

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
            <Card title={t('Identité')} style={{ marginBottom: 16 }}>
              <Form.Item name="orgName" label={t('Nom de l’organisation')}>
                <Input placeholder={t('Ex. Direction générale')} maxLength={200} />
              </Form.Item>
            </Card>

            <Card title={t('Coordonnées')}>
              <Row gutter={16}>
                <Col xs={24} md={12}>
                  <Form.Item
                    name="contactEmail"
                    label={t('E-mail de contact')}
                    rules={[{ type: 'email', message: t('Adresse e-mail invalide') }]}
                  >
                    <Input placeholder="contact@exemple.ci" maxLength={200} />
                  </Form.Item>
                </Col>
                <Col xs={24} md={12}>
                  <Form.Item
                    name="websiteUrl"
                    label={t('Site web')}
                    rules={[{ pattern: WEBSITE_URL_PATTERN, message: t('URL absolue attendue (https://…)') }]}
                  >
                    <Input placeholder="https://exemple.ci" maxLength={300} />
                  </Form.Item>
                </Col>
              </Row>
            </Card>
          </Col>

          <Col xs={24} lg={10}>
            <Card title={t('Logo')}>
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
                  {logoUrl ? (
                    // `<img>` et non `next/image` : la source est un endpoint de l'API, servi
                    // sous un jeton de version pour casser le cache après un dépôt. L'optimiseur
                    // exigerait de déclarer cet hôte en `remotePatterns` et remettrait sa propre
                    // couche de cache entre le dépôt et l'aperçu — l'inverse du but recherché.
                    <img
                      src={logoUrl}
                      alt={t('Logo des e-mails')}
                      style={{ maxHeight: 72, maxWidth: '100%' }}
                    />
                  ) : (
                    <Typography.Text type="secondary">
                      {hasLocalLogo
                        ? (setting?.logoOriginalName ?? setting?.logoFileName)
                        : t('Aucun logo déposé')}
                    </Typography.Text>
                  )}
                </div>

                <Space wrap>
                  <Upload {...uploadProps}>
                    <Button>{hasLocalLogo ? t('Remplacer') : t('Déposer un logo')}</Button>
                  </Upload>
                  {hasLocalLogo && (
                    <Button danger onClick={removeLogo}>
                      {t('Retirer')}
                    </Button>
                  )}
                </Space>
              </Space>
            </Card>
          </Col>
        </Row>
      </Form>

      <Card
        title={t('Aperçu de l’e-mail')}
        style={{ marginTop: 16, ...(state === 'ready' ? {} : { display: 'none' }) }}
        extra={
          <Typography.Text type="secondary" style={{ fontSize: fontSize.xs }}>
            {t('Notification d’exemple — rendu réel du gabarit')}
          </Typography.Text>
        }
      >
        <Typography.Paragraph type="secondary">
          {t(
            'Les valeurs saisies ci-dessus apparaissent immédiatement. Le rendu final dépend du client de messagerie du destinataire (Outlook, Gmail…), qui applique ses propres règles d’affichage.',
          )}
        </Typography.Paragraph>
        {/* iframe et non `dangerouslySetInnerHTML` : le gabarit porte ses propres styles,
            calibrés pour les clients mail. Injecté dans la page, il en hériterait la
            typographie et contaminerait l'application avec ses règles — l'aperçu ne
            montrerait plus ce qui part réellement. */}
        <iframe
          title={t('Aperçu de l’e-mail de notification')}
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
