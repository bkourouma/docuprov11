'use client';

import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Alert,
  App,
  Button,
  Card,
  Checkbox,
  Col,
  DatePicker,
  Divider,
  Form,
  Input,
  Row,
  Select,
  Space,
  Spin,
  Tooltip,
  Typography,
  Upload,
  type InputRef,
  type UploadFile,
} from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { PageHeader } from '../../components/PageHeader';
import { AiFilledTag, FormSection } from '../../components/FormSection';
import { LoadFailure } from '../../components/LoadFailure';
import { TableSkeleton } from '../../components/skeletons';
import { useNotify } from '../../components/feedback';
import { icons } from '../../theme/icons';
import { useT } from '../../i18n/LocaleProvider';
import type { TFunction } from '../../i18n/types';
import { NewExternalEntityModal } from '../../components/mail/NewExternalEntityModal';
import { personName } from '../../components/mail/mailFormat';
import {
  aiExtractionAvailability,
  createArrivee,
  extractMailWithAi,
  externalEntityTypesApi,
  getScannedDocument,
  listActors,
  listDestinataireRoles,
  listExternalEntities,
  nextArriveeReference,
  uploadScannedDocument,
  type Actor,
  type DestinataireRole,
  type ExternalEntityRow,
  type ExternalEntityTypeRow,
  type MailAiExtraction,
} from '../../lib/courriers';

/** Extensions lisibles par l'analyse IA — doit rester aligné sur `MEDIA_TYPES` côté API. */
const AI_ACCEPT = '.pdf,.jpg,.jpeg,.png,.gif,.webp';

/**
 * Largeur maximale de la colonne de saisie : au-delà, la ligne devient trop longue à parcourir
 * entre son libellé et sa fin. La grille étant à deux colonnes, le bloc vaut deux fois cette
 * largeur plus la gouttière.
 */
const FIELD_COL_MAX = 640;
const CONTENT_MAX_WIDTH = FIELD_COL_MAX * 2 + 16;

interface FormValues {
  title: string;
  date: Dayjs;
  nReference?: string;
  reference?: string;
  dateEnregistrementCourrier?: Dayjs;
  externalEntityId?: number;
  destinataireRoleId: number;
  enCopieUserGroupIds?: number[];
  description?: string;
  file?: UploadFile[];
}

/** Listes chargées à l'ouverture de l'écran ; une liste manquante est dite, jamais passée sous silence. */
type ListKey = 'roles' | 'entities' | 'actors' | 'types' | 'ref' | 'scan';

/** Ce que la liste désigne, dans la phrase « Ces données n’ont pas pu être chargées : … » (traduit à l'appel). */
const listLabels = (t: TFunction): Record<ListKey, string> => ({
  roles: t('destinataires'),
  entities: t('expéditeurs'),
  actors: t('personnes en copie'),
  types: t('types d’expéditeur'),
  ref: t('prochain n° d’enregistrement'),
  scan: t('document scanné rattaché'),
});

/** Remplace le jeton d'un texte déjà traduit par un nœud React, sans couper la phrase en morceaux traduits. */
function withNode(text: string, token: string, node: ReactNode): ReactNode {
  const [before, ...rest] = text.split(token);
  return (
    <>
      {before}
      {node}
      {rest.join(token)}
    </>
  );
}

/** Jeton de substitution d'un nœud React dans une phrase traduite (caractère de contrôle, absent des textes). */
const NODE_TOKEN = '\u0001';

const LIST_ORDER: ListKey[] = ['roles', 'entities', 'actors', 'types', 'ref', 'scan'];

function EnregistrementForm() {
  const { t, tn } = useT();
  // `message` reste utilisé pour le seul message de succès, dont la durée est allongée (lien à cliquer).
  const { message } = App.useApp();
  const notify = useNotify();
  const router = useRouter();
  const params = useSearchParams();
  const scanIdParam = params.get('scanId');
  const scanId = scanIdParam ? Number(scanIdParam) : null;

  const [form] = Form.useForm<FormValues>();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  // Garde contre la double soumission : `saving` (état) ne suffit pas pour deux « Entrée » rapprochés.
  const savingRef = useRef(false);
  // Scan déjà déposé pour ce fichier : un nouvel essai après un échec d'enregistrement ne le redépose pas.
  const uploadedRef = useRef<{ file: File; scannedDocumentId: number } | null>(null);
  const objetRef = useRef<InputRef>(null);
  const [loadFailed, setLoadFailed] = useState<ListKey[]>([]);

  const [actors, setActors] = useState<Actor[]>([]);
  const [roles, setRoles] = useState<DestinataireRole[]>([]);
  const [entities, setEntities] = useState<Array<{ externalEntityId: number; label: string }>>([]);
  const [entityTypes, setEntityTypes] = useState<ExternalEntityTypeRow[]>([]);
  const [scanFile, setScanFile] = useState<string | null>(null);
  const [newEntityOpen, setNewEntityOpen] = useState(false);

  // Saisie automatique par IA : proposée seulement si l'API a une clé configurée.
  const [aiAvailable, setAiAvailable] = useState(false);
  const [aiEnabled, setAiEnabled] = useState(false);
  const [analysing, setAnalysing] = useState(false);
  const [unmatchedSender, setUnmatchedSender] = useState<string | null>(null);
  // Champs pré-remplis par l'IA (§8.I : "clearly show AI-filled fields") — retiré du lot dès que
  // l'agent modifie le champ à la main, car ce n'est plus une valeur proposée par le modèle.
  const [aiFilled, setAiFilled] = useState<Set<string>>(new Set());
  // Garde contre le faux positif : `form.setFieldsValue()` déclenche aussi `onValuesChange`, qui
  // sinon effacerait les tags « IA » à l'instant même où on vient de les poser.
  const justAiSetRef = useRef<Set<string>>(new Set());

  /**
   * Charge toutes les listes de l'écran. Une liste qui échoue est mémorisée dans `loadFailed`
   * (l'écran le dit et propose « Réessayer », qui relance TOUT) ; les valeurs déjà chargées sont
   * conservées, et ce que l'agent a déjà saisi n'est jamais écrasé.
   */
  const loadAll = useCallback(async () => {
    const [a, r, e, ty, ref, ai, scan] = await Promise.allSettled([
      listActors(),
      listDestinataireRoles(),
      listExternalEntities(),
      // Types : uniquement pour le formulaire de création d'expéditeur (le champ y est facultatif).
      externalEntityTypesApi.list(),
      nextArriveeReference(),
      aiExtractionAvailability(),
      scanId != null ? getScannedDocument(scanId) : Promise.resolve(null),
    ]);
    const failed = new Set<ListKey>();
    if (a.status === 'fulfilled') setActors(a.value);
    else failed.add('actors');
    if (r.status === 'fulfilled') setRoles(r.value);
    else failed.add('roles');
    if (e.status === 'fulfilled') setEntities(e.value);
    else failed.add('entities');
    if (ty.status === 'fulfilled') setEntityTypes(ty.value);
    else failed.add('types');
    // La disponibilité de l'IA n'est pas une liste de choix : si elle échoue, la saisie
    // automatique n'est simplement pas proposée.
    if (ai.status === 'fulfilled') setAiAvailable(ai.value.enabled);
    if (ref.status === 'rejected') failed.add('ref');
    if (scan.status === 'fulfilled') {
      if (scan.value) setScanFile(scan.value.fileName ?? t('Scan #{id}', { id: scanId ?? '' }));
    } else {
      failed.add('scan');
    }
    // Jour seul : l'heure d'enregistrement est posée à la soumission (cf. `submit`), pas au
    // chargement de l'écran. Un champ déjà rempli (nouvelle tentative) n'est pas écrasé.
    form.setFieldsValue({
      ...(!form.getFieldValue('nReference') && ref.status === 'fulfilled' && ref.value.nReference
        ? { nReference: ref.value.nReference }
        : {}),
      ...(!form.getFieldValue('dateEnregistrementCourrier')
        ? { dateEnregistrementCourrier: dayjs().startOf('day') }
        : {}),
    });
    setLoadFailed(LIST_ORDER.filter((k) => failed.has(k)));
    setLoading(false);
  }, [form, scanId, t]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Focus initial sur « Objet » dès que le formulaire est affiché (il reste monté, masqué,
  // pendant le chargement). Un scan rattaché ne pré-remplit aucun champ : « Objet » est aussi
  // le premier champ à renseigner dans ce parcours.
  useEffect(() => {
    if (!loading) objetRef.current?.focus();
  }, [loading]);

  const actorOptions = useMemo(
    () => actors.map((a) => ({ value: a.userGroupId, label: personName(a.label) })),
    [actors],
  );

  /**
   * Expéditeur fraîchement créé depuis le « + » : on l'ajoute à la liste et on le sélectionne dans
   * le formulaire — c'est bien celui du courrier en cours de saisie.
   */
  const onEntityCreated = (created: ExternalEntityRow) => {
    setEntities((prev) => [...prev, created]);
    // `setFields` et non `setFieldValue` — ce dernier réassigne des tableaux d'erreurs frais au
    // champ et déclenche le faux positif antd « There may be circular references » (rc-util).
    form.setFields([{ name: 'externalEntityId', value: created.externalEntityId }]);
  };

  // Un rôle sans porteur n'enverrait le courrier à personne : on le laisse sélectionnable (le
  // paramétrage des rôles peut être en cours) mais l'écran le dit, plutôt qu'un envoi muet.
  const roleOptions = useMemo(
    () =>
      roles.map((r) => ({
        value: r.roleId,
        label: r.userCount > 0 ? r.label : t('{label} (aucun utilisateur)', { label: r.label }),
      })),
    [roles, t],
  );

  const loadFailureTitle = (() => {
    if (loadFailed.length === 0) return null;
    const labels = listLabels(t);
    // Séparateur localisé (arabe : « ، ») ; le nom de chaque liste est traduit avant d'être assemblé.
    const noms = loadFailed.map((k) => labels[k]).join(t(', '));
    return loadFailed.length === 1
      ? t('Cette donnée n’a pas pu être chargée : {noms}.', { noms })
      : t('Ces données n’ont pas pu être chargées : {noms}.', { noms });
  })();

  // Le bouton « Enregistrer le courrier » reste grisé tant qu'une liste obligatoire manque, et
  // le dit : un bouton grisé sans motif ne laisse que l'impasse.
  const blockReason = (() => {
    if (loading) return null;
    const rolesFailed = loadFailed.includes('roles');
    const entitiesFailed = loadFailed.includes('entities');
    if (rolesFailed && entitiesFailed) {
      return t(
        'Enregistrement impossible : la liste des destinataires et la liste des expéditeurs n’ont pas pu être chargées. Utilisez « Réessayer ».',
      );
    }
    if (rolesFailed) {
      return t(
        'Enregistrement impossible : la liste des destinataires n’a pas pu être chargée. Utilisez « Réessayer ».',
      );
    }
    if (entitiesFailed) {
      return t(
        'Enregistrement impossible : la liste des expéditeurs n’a pas pu être chargée. Utilisez « Réessayer ».',
      );
    }
    if (roles.length === 0) {
      return t(
        'Enregistrement impossible : aucun rôle destinataire n’est paramétré, le courrier ne pourrait être adressé à personne.',
      );
    }
    return null;
  })();

  /**
   * Analyse le document déposé et pose les valeurs lues dans le formulaire. Le modèle propose,
   * l'agent dispose : rien n'est enregistré ici, et les champs restent modifiables. On ne touche
   * ni au n° d'enregistrement (attribué par le serveur) ni à la date d'enregistrement (aujourd'hui).
   */
  const analyse = async (file: File) => {
    setAnalysing(true);
    setUnmatchedSender(null);
    try {
      const r: MailAiExtraction = await extractMailWithAi(file);

      // Une date illisible par dayjs (format inattendu, jour inexistant) est ignorée plutôt que
      // posée en « Invalid Date », qui casserait le DatePicker sans rien dire.
      const date = r.date ? dayjs(r.date, 'YYYY-MM-DD', true) : null;
      const filled: Partial<FormValues> = {};
      if (r.title) filled.title = r.title;
      if (date?.isValid()) filled.date = date;
      if (r.reference) filled.reference = r.reference;
      if (r.externalEntityId != null) filled.externalEntityId = r.externalEntityId;
      if (r.destinataireRoleId != null) filled.destinataireRoleId = r.destinataireRoleId;
      if (r.description) filled.description = r.description;

      // Un PDF analysé EST le courrier numérisé : on le pose aussi dans le champ de dépôt pour
      // éviter à l'agent de sélectionner deux fois le même fichier. Une image, elle, ne convient
      // pas au champ (réservé au PDF) et n'y est pas reportée.
      if (file.name.toLowerCase().endsWith('.pdf')) {
        filled.file = [
          {
            uid: '-1',
            name: file.name,
            status: 'done',
            originFileObj: file as UploadFile['originFileObj'],
          },
        ];
      }

      const filledFieldNames = Object.keys(filled).filter((k) => k !== 'file');
      justAiSetRef.current = new Set(filledFieldNames);
      form.setFieldsValue(filled);
      setAiFilled(new Set(filledFieldNames));
      const count = filledFieldNames.length;
      if (count === 0) {
        notify.warning(t("Aucune donnée exploitable n'a pu être lue sur ce document."));
      } else {
        notify.success(
          tn(
            count,
            "{count} champ pré-rempli. Relisez avant d'enregistrer.",
            "{count} champs pré-remplis. Relisez avant d'enregistrer.",
          ),
        );
      }

      // Expéditeur lu mais absent du référentiel : on le signale avec le nom, plutôt que de laisser
      // le champ vide sans explication — l'agent crée la fiche via le « + ».
      if (r.externalEntityId == null && r.externalEntityLabel) {
        setUnmatchedSender(r.externalEntityLabel);
      }
    } catch (e) {
      notify.error(e, t('L’analyse du document a échoué.'));
    } finally {
      setAnalysing(false);
    }
  };

  const submit = async (v: FormValues) => {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      // §05 : l'heure d'enregistrement est celle du clic « Enregistrer le courrier ». Le champ ne
      // porte que le jour ; l'heure est posée ici, sinon un écran resté ouvert horodaterait le
      // courrier à l'heure de son ouverture.
      const now = dayjs();
      const dateEnregistrementCourrier = v.dateEnregistrementCourrier
        ?.hour(now.hour())
        .minute(now.minute())
        .second(now.second())
        .millisecond(now.millisecond());

      // Le PDF entre par la file §07, seule porte d'entrée d'un binaire dans le flux courrier :
      // on dépose d'abord, puis l'enregistrement promeut le scan en document GED et le marque traité.
      let scannedDocumentId = scanId ?? undefined;
      const picked = v.file?.[0]?.originFileObj;
      if (picked) {
        if (uploadedRef.current?.file === picked) {
          scannedDocumentId = uploadedRef.current.scannedDocumentId;
        } else {
          scannedDocumentId = (await uploadScannedDocument(picked)).mailScannedDocumentId;
          uploadedRef.current = { file: picked, scannedDocumentId };
        }
      }

      const created = (await createArrivee({
        title: v.title.trim(),
        date: v.date.format('YYYY-MM-DD'),
        destinataireRoleId: v.destinataireRoleId,
        nReference: v.nReference?.trim() || undefined,
        reference: v.reference?.trim() || undefined,
        description: v.description?.trim() || undefined,
        dateEnregistrementCourrier: dateEnregistrementCourrier?.toISOString(),
        externalEntityId: v.externalEntityId,
        enCopieUserGroupIds: v.enCopieUserGroupIds?.length ? v.enCopieUserGroupIds : undefined,
        scannedDocumentId,
      })) as { nReference?: string | null } | undefined;
      // Le numéro attribué par le serveur (celui de la réponse) prime ; à défaut, celui du champ.
      const numero = created?.nReference || v.nReference?.trim() || '';
      const done = numero ? t('Courrier n° {numero} enregistré.', { numero }) : t('Courrier enregistré.');
      message.success({
        // Issu d'un document scanné : la destination ne change pas (formulaire vide), mais le
        // lien laisse revenir à la file ; durée allongée pour avoir le temps de le cliquer.
        content:
          scanId != null ? (
            <>
              {done} <Link href="/courriers/documents-scannes">{t('Retour aux documents scannés')}</Link>
            </>
          ) : (
            done
          ),
        duration: scanId != null ? 6 : 3,
      });
      // On reste sur l'écran de saisie pour enchaîner l'enregistrement du courrier suivant,
      // au lieu de rediriger vers le Contrôle.
      form.resetFields();
      uploadedRef.current = null;
      setScanFile(null);
      setAiFilled(new Set());
      setUnmatchedSender(null);
      const ref = await nextArriveeReference().catch(() => null);
      // Numéro suivant illisible : le champ reste à saisir à la main, et l'écran le dit.
      setLoadFailed((prev) => {
        const without = prev.filter((k) => k !== 'ref');
        return ref ? without : [...without, 'ref'];
      });
      form.setFieldsValue({
        nReference: ref?.nReference || undefined,
        dateEnregistrementCourrier: dayjs().startOf('day'),
      });
      if (scanId != null) router.replace('/courriers/enregistrement');
      // Enchaîner : le curseur revient sur « Objet » pour le courrier suivant.
      objetRef.current?.focus();
    } catch (e) {
      notify.error(e, t('L’enregistrement a échoué.'));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  // Retire un champ du lot « IA » dès que l'agent le modifie lui-même — sauf si ce changement est
  // celui que l'analyse IA vient tout juste de poser (voir `justAiSetRef`).
  const onValuesChange = (changed: Partial<FormValues>) => {
    const keys = Object.keys(changed);
    if (keys.length === 0) return;
    setAiFilled((prev) => {
      if (prev.size === 0) return prev;
      let next = prev;
      for (const k of keys) {
        if (justAiSetRef.current.has(k)) {
          justAiSetRef.current.delete(k);
          continue;
        }
        if (next.has(k)) {
          if (next === prev) next = new Set(prev);
          next.delete(k);
        }
      }
      return next;
    });
  };

  /** Libellé de champ + étiquette « IA » si l'analyse automatique vient de le pré-remplir. */
  const labelWithAi = (text: string, key: keyof FormValues) => (
    <Space size={6}>
      <span>{text}</span>
      {aiFilled.has(key) && <AiFilledTag />}
    </Space>
  );

  return (
    <div style={{ maxWidth: CONTENT_MAX_WIDTH }}>
      <PageHeader title={t("Enregistrement d'un courrier")} />

      <NewExternalEntityModal
        open={newEntityOpen}
        onClose={() => setNewEntityOpen(false)}
        onCreated={onEntityCreated}
        types={entityTypes}
        typesFailed={loadFailed.includes('types')}
        onRetryTypes={loadAll}
      />

      {scanFile && (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          message={t('Document scanné rattaché')}
          description={withNode(
            t("Ce courrier sera rattaché au scan {fichier}, qui sera marqué comme traité à l'enregistrement.", {
              fichier: NODE_TOKEN,
            }),
            NODE_TOKEN,
            <span className="da-mono">{scanFile}</span>,
          )}
        />
      )}

      {loadFailureTitle && (
        <LoadFailure variant="inline" title={loadFailureTitle} onRetry={loadAll} />
      )}

      {aiAvailable && (
        <Card size="small" style={{ marginBottom: 16 }}>
          <Checkbox
            checked={aiEnabled}
            onChange={(e) => {
              setAiEnabled(e.target.checked);
              if (!e.target.checked) {
                setUnmatchedSender(null);
                setAiFilled(new Set());
              }
            }}
          >
            {t('Saisie automatique par IA')}
          </Checkbox>

          {aiEnabled && (
            <div style={{ marginTop: 12 }}>
              <Spin spinning={analysing} tip={t('Analyse du document en cours…')}>
                <Upload.Dragger
                  accept={AI_ACCEPT}
                  maxCount={1}
                  showUploadList={false}
                  disabled={analysing}
                  // Dépôt local : le fichier part vers l'analyse, pas vers le coffre — d'où le
                  // `false`, qui coupe l'envoi XHR interne d'AntD.
                  beforeUpload={(f) => {
                    void analyse(f as unknown as File);
                    return false;
                  }}
                >
                  <p style={{ margin: 0 }}>
                    <icons.upload size={22} />
                  </p>
                  <p className="ant-upload-text">{t('Déposer le courrier à analyser')}</p>
                  <p className="ant-upload-hint">{t('PDF, JPG, PNG, GIF ou WebP — 10 Mo maximum.')}</p>
                </Upload.Dragger>
              </Spin>

              {unmatchedSender && (
                <Alert
                  type="warning"
                  showIcon
                  style={{ marginTop: 12 }}
                  message={t('Expéditeur non reconnu')}
                  description={withNode(
                    t(
                      'Le document mentionne {expediteur}, absent des correspondants enregistrés. Sélectionnez-en un, ou créez-le avec le bouton « + » du champ Expéditeur.',
                      { expediteur: NODE_TOKEN },
                    ),
                    NODE_TOKEN,
                    <strong>{unmatchedSender}</strong>,
                  )}
                />
              )}
            </div>
          )}
        </Card>
      )}

      <Card>
        {loading && <TableSkeleton rows={5} columns={2} label={t('Chargement du formulaire…')} />}
        {/* Le formulaire reste monté (masqué) pendant le chargement : ses champs reçoivent les
            valeurs par défaut dès la première réponse. */}
        <div style={{ display: loading ? 'none' : undefined }}>
          <Form<FormValues>
            form={form}
            layout="vertical"
            onFinish={(v) => void submit(v)}
            onValuesChange={onValuesChange}
            requiredMark
          >
            {/* Ordre du DOM = ordre de saisie (c'est lui que suit la touche Tab) : Objet, Date du
                courrier, Référence expéditeur, Expéditeur, Destinataire, En copie, PDF, Résumé, puis
                « Date d'enregistrement » et « N° d'enregistrement » (remplis par le système mais
                modifiables), puis les boutons. Aucun `order` CSS : ordre visuel = ordre de tabulation
                = ordre du DOM. */}
            <div>
              <FormSection first title={t('Identification du courrier')}>
                <Row gutter={16}>
                  <Col xs={24} md={12}>
                    <Form.Item
                      name="title"
                      label={labelWithAi(t('Objet du courrier'), 'title')}
                      // `whitespace` : un texte fait d'espaces est refusé avant tout dépôt du PDF.
                      rules={[{ required: true, whitespace: true, message: t("L'objet est obligatoire") }]}
                    >
                      <Input ref={objetRef} placeholder={t('Ex. Demande de subvention')} />
                    </Form.Item>
                  </Col>
                  <Col xs={24} md={12}>
                    <Form.Item
                      name="date"
                      label={labelWithAi(t('Date du courrier'), 'date')}
                      rules={[{ required: true, message: t('La date est obligatoire') }]}
                    >
                      <DatePicker
                        style={{ width: '100%' }}
                        format="DD/MM/YYYY"
                        placeholder={t('JJ/MM/AAAA')}
                      />
                    </Form.Item>
                  </Col>
                </Row>
              </FormSection>

              <div>
                <FormSection title={t('Expéditeur et destinataire')}>
                  <Row gutter={16}>
                    <Col xs={24} md={12}>
                      <Form.Item
                        name="reference"
                        label={labelWithAi(t('Référence expéditeur'), 'reference')}
                        rules={[
                          {
                            required: true,
                            whitespace: true,
                            message: t('La référence expéditeur est obligatoire'),
                          },
                        ]}
                      >
                        <Input placeholder={t('Référence du correspondant')} />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={12}>
                      <Form.Item
                        label={labelWithAi(t('Expéditeur (entité externe)'), 'externalEntityId')}
                        htmlFor="externalEntityId"
                        required
                      >
                        <Space.Compact style={{ width: '100%' }}>
                          {/* Le Form.Item porteur du champ est `noStyle` : sans cela AntD imbriquerait
                              deux libellés, et la règle « obligatoire » se dupliquerait à l'écran. */}
                          <Form.Item
                            name="externalEntityId"
                            noStyle
                            rules={[{ required: true, message: t("L'expéditeur est obligatoire") }]}
                          >
                            <Select
                              allowClear
                              showSearch
                              optionFilterProp="label"
                              placeholder={t('Sélectionner un correspondant')}
                              notFoundContent={
                                loadFailed.includes('entities')
                                  ? t('La liste n’a pas pu être chargée.')
                                  : undefined
                              }
                              options={entities.map((e) => ({
                                value: e.externalEntityId,
                                label: e.label,
                              }))}
                            />
                          </Form.Item>
                          <Tooltip title={t('Créer un expéditeur')}>
                            <Button
                              // Aucune taille ni hauteur forcee : le bouton fait la meme hauteur que
                              // le champ auquel il est colle, les deux tiennent de `controlHeight`.
                              icon={<icons.add size={16} />}
                              aria-label={t('Créer un expéditeur')}
                              onClick={() => setNewEntityOpen(true)}
                            />
                          </Tooltip>
                        </Space.Compact>
                      </Form.Item>
                    </Col>

                    <Col xs={24} md={12}>
                      <Form.Item
                        name="destinataireRoleId"
                        label={labelWithAi(t('Destinataire'), 'destinataireRoleId')}
                        rules={[{ required: true, message: t('Le destinataire est obligatoire') }]}
                      >
                        <Select
                          showSearch
                          optionFilterProp="label"
                          placeholder={t('Sélectionner un rôle destinataire')}
                          options={roleOptions}
                          notFoundContent={
                            loadFailed.includes('roles')
                              ? t('La liste n’a pas pu être chargée.')
                              : roles.length === 0
                                ? t('Aucun rôle destinataire n’est paramétré.')
                                : undefined
                          }
                        />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={12}>
                      <Form.Item name="enCopieUserGroupIds" label={t('En copie (facultatif)')}>
                        <Select
                          mode="multiple"
                          allowClear
                          showSearch
                          optionFilterProp="label"
                          placeholder={t('Aucun')}
                          options={actorOptions}
                        />
                      </Form.Item>
                    </Col>
                  </Row>
                </FormSection>

                <FormSection title={t('Pièce jointe et description')}>
                  <Row gutter={16}>
                    <Col xs={24} md={12}>
                      <Form.Item
                        name="file"
                        label={t('Courrier numérisé (PDF)')}
                        valuePropName="fileList"
                        getValueFromEvent={(e: { fileList?: UploadFile[] }) => e?.fileList ?? []}
                        // Arrivé depuis la file §07, le binaire est déjà là : n'exiger un dépôt que
                        // lorsqu'aucun scan n'est rattaché, sinon le parcours scan devient insoumettable.
                        rules={
                          scanId == null
                            ? [{ required: true, message: t('Le courrier numérisé est obligatoire') }]
                            : undefined
                        }
                      >
                        <Upload
                          accept=".pdf"
                          maxCount={1}
                          listType="text"
                          beforeUpload={(f) => {
                            if (!f.name.toLowerCase().endsWith('.pdf')) {
                              message.error(t('Seuls les fichiers PDF sont acceptés.'));
                              return Upload.LIST_IGNORE;
                            }
                            return false; // dépôt différé : le binaire ne part qu'à la soumission
                          }}
                        >
                          <Button icon={<icons.upload size={16} />}>{t('Sélectionner un PDF')}</Button>
                        </Upload>
                      </Form.Item>
                    </Col>

                    <Col xs={24} md={12}>
                      <Form.Item
                        name="description"
                        label={labelWithAi(t('Résumé / description (facultatif)'), 'description')}
                      >
                        <Input.TextArea rows={3} placeholder={t('Résumé du courrier')} />
                      </Form.Item>
                    </Col>
                  </Row>
                </FormSection>
              </div>

              <div>
                <Row gutter={16}>
                  <Col xs={24} md={12}>
                    <Form.Item
                      name="dateEnregistrementCourrier"
                      label={t("Date d'enregistrement")}
                      rules={[
                        { required: true, message: t("La date d'enregistrement est obligatoire") },
                      ]}
                    >
                      <DatePicker
                        style={{ width: '100%' }}
                        format="DD/MM/YYYY"
                        placeholder={t('JJ/MM/AAAA')}
                      />
                    </Form.Item>
                  </Col>
                  <Col xs={24} md={12}>
                    <Form.Item
                      name="nReference"
                      label={t("N° d'enregistrement")}
                      rules={[
                        { required: true, message: t("Le n° d'enregistrement est obligatoire") },
                      ]}
                    >
                      <Input className="da-mono" placeholder={t('Ex. 2026-0001')} />
                    </Form.Item>
                  </Col>
                </Row>
              </div>

              <div>
                <Divider style={{ marginTop: 8 }} />
                <Space>
                  <Button
                    type="primary"
                    htmlType="submit"
                    loading={saving}
                    disabled={blockReason !== null}
                    aria-describedby={blockReason ? 'enregistrement-motif' : undefined}
                    icon={<icons.check size={16} />}
                  >
                    {t('Enregistrer le courrier')}
                  </Button>
                  <Button onClick={() => router.back()}>{t('Annuler')}</Button>
                </Space>
                {blockReason && (
                  <Typography.Paragraph
                    id="enregistrement-motif"
                    type="secondary"
                    style={{ marginTop: 12, marginBottom: 0 }}
                  >
                    {blockReason}
                  </Typography.Paragraph>
                )}
              </div>
            </div>
          </Form>
        </div>
      </Card>
    </div>
  );
}

export default function EnregistrementPage() {
  return (
    <Suspense fallback={null}>
      <EnregistrementForm />
    </Suspense>
  );
}
