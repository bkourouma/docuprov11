'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  Alert,
  Button,
  Card,
  Descriptions,
  Input,
  Modal,
  Radio,
  Select,
  Space,
  Table,
  Tabs,
  Typography,
} from 'antd';
import type { TableColumnsType } from 'antd';
import { PageHeader } from '../../components/PageHeader';
import { LinkButton } from '../../components/LinkButton';
import { EmptyState } from '../../components/EmptyState';
import { AccessDenied } from '../../components/AccessDenied';
import { LoadFailure } from '../../components/LoadFailure';
import { FormField } from '../../components/FieldLabel';
import { DetailSkeleton } from '../../components/skeletons';
import { useConfirm, useNotify } from '../../components/feedback';
import { DocumentPicker } from '../../components/documents/DocumentPicker';
import { AccessTag, PublicationTag, SpaceKindTag } from '../../components/espaces/SpaceBadges';
import { DocumentCount } from '../../components/espaces/SpaceCount';
import { SpaceFormModal } from '../../components/espaces/SpaceFormModal';
import { ROW_ACTION_STYLE, SpaceDocumentsTable } from '../../components/espaces/SpaceDocumentsTable';
import { icons, iconDefaults } from '../../theme/icons';
import { fontSize, space as spacing } from '../../theme/tokens';
import { ApiError } from '../../lib/api';
import { getMe } from '../../lib/auth';
import { goBackOr } from '../../lib/back-navigation';
import { isModifiedClick, type LinkClickEvent } from '../_lib/modified-click';
import { SLUG_MAX } from '../../lib/espaces-logic';
import { slugCollisionMessage, validateSlugT } from '../_lib/slug-validation';
import { useT } from '../../i18n/LocaleProvider';
import type { TFunction } from '../../i18n/types';
import {
  GED_SPACE_PERMISSION_LABELS,
  espacesApi,
  publicPath,
  type GedSpaceDetail,
  type GedSpaceDocumentRow,
  type GedSpaceMemberCandidates,
  type GedSpaceMemberRow,
  type GedSpacePermission,
} from '../../lib/espaces';

const SHORT_FIELD = spacing.xxxl * 4;
const MID_FIELD = spacing.xxxl * 5;
const ACTION_COL = spacing.xxxl * 3;

/** Options de droit : fonction (et non constante) car les libellés dépendent de la langue. */
const permissionOptions = (t: TFunction) =>
  ([0, 1, 2] as const).map((p) => ({
    value: p,
    label: t(GED_SPACE_PERMISSION_LABELS[p]),
  }));

/**
 * Docu-GED lot 4a — détail d'un espace.
 *
 * Les boutons suivent `canManage` / `canContribute` / `myAccess` pour ne pas proposer ce qui sera
 * refusé, mais l'API reste l'autorité : chaque échec affiche SON message (`notify.error`).
 */
export default function EspaceDetailPage() {
  const { t, tn, format } = useT();
  const { spaceId } = useParams<{ spaceId: string }>();
  const id = Number(spaceId);
  const router = useRouter();
  const notify = useNotify();
  const { confirm } = useConfirm();

  const [space, setSpace] = useState<GedSpaceDetail | null>(null);
  const [documents, setDocuments] = useState<GedSpaceDocumentRow[]>([]);
  const [members, setMembers] = useState<GedSpaceMemberRow[]>([]);
  /** Identifiant d'URL non numérique : on n'appelle pas l'API et on ne montre jamais de squelette. */
  const invalidId = !Number.isInteger(id) || id <= 0;
  const [loading, setLoading] = useState(!invalidId);
  /** Échec de lecture (404, 403 ou panne) : mémorisé, jamais confondu avec « introuvable ». */
  const [loadError, setLoadError] = useState<unknown>(null);
  /** Une actualisation (après rattachement, droit…) a échoué : les données affichées sont peut-être périmées. */
  const [staleFailed, setStaleFailed] = useState(false);
  const [editing, setEditing] = useState(false);
  const [attaching, setAttaching] = useState(false);
  const [publishing, setPublishing] = useState(false);
  /** Avertissement renvoyé par la dernière publication (documents confidentiels). */
  const [publishWarning, setPublishWarning] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [detail, docs] = await Promise.all([espacesApi.get(id), espacesApi.listDocuments(id)]);
      setSpace(detail);
      setMembers(detail.members);
      setDocuments(docs);
      setLoadError(null);
      setStaleFailed(false);
    } catch (e) {
      setLoadError(e ?? new Error('Chargement impossible'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (!invalidId) void load();
  }, [invalidId, load]);

  /** Relit documents et détail (sans squelette) ; un échec est dit en bandeau, avec « Réessayer ». */
  const reloadDocuments = async () => {
    try {
      setDocuments(await espacesApi.listDocuments(id));
      setSpace(await espacesApi.get(id));
      setStaleFailed(false);
    } catch {
      setStaleFailed(true);
    }
  };

  const detach = async (documentId: number) => {
    const label = documents.find((d) => d.documentId === documentId)?.label;
    try {
      await espacesApi.detachDocument(id, documentId);
      notify.success(
        label
          ? t('« {label} » détaché de l’espace. Le document n’est pas supprimé.', { label })
          : t('Document détaché'),
      );
      await reloadDocuments();
    } catch (e) {
      notify.error(e, t('Détachement impossible.'));
    }
  };

  const unpublish = async () => {
    // Une erreur remonte à `useConfirm` : la modale reste ouverte et la dit.
    await espacesApi.unpublish(id);
    notify.success(t('Espace « {label} » dépublié', { label: space?.label ?? '' }));
    setPublishWarning(null);
    await load();
  };

  const remove = () =>
    confirm({
      title: t("Supprimer l'espace « {label} » ?", { label: space?.label ?? '' }),
      content: t(
        "L'espace disparaît des listes (suppression logique). Les documents rattachés ne sont pas supprimés.",
      ),
      kind: 'delete',
      onOk: async () => {
        await espacesApi.remove(id);
        notify.success(t('Espace « {label} » supprimé', { label: space?.label ?? '' }));
        router.push('/espaces');
      },
    });

  const crumbRoot = [{ label: t('Espaces'), href: '/espaces' }];

  /** Retour : la page précédente de l'application quand elle existe, sinon la liste des espaces. */
  const back = (e: LinkClickEvent) => {
    if (isModifiedClick(e)) return; // Ctrl / Cmd / Maj + clic : le navigateur ouvre le lien à sa façon.
    e.preventDefault();
    goBackOr(router, '/espaces');
  };

  if (loading && !space && !invalidId) {
    return (
      <div>
        <PageHeader title={t('Espace')} breadcrumb={crumbRoot} />
        <DetailSkeleton />
      </div>
    );
  }
  if (!space) {
    const notFound = invalidId || (loadError instanceof ApiError && loadError.status === 404);
    const forbidden = loadError instanceof ApiError && loadError.status === 403;
    return (
      <div>
        <PageHeader title={t('Espace')} breadcrumb={crumbRoot} />
        <Card>
          {forbidden ? (
            <AccessDenied title={t('Vous n’avez pas accès à cet espace.')} />
          ) : notFound ? (
            <EmptyState
              icon="alert"
              title={
                invalidId
                  ? t('L’identifiant d’espace est invalide.')
                  : t('Cet espace est introuvable ou inaccessible.')
              }
              action={
                <LinkButton href="/espaces" onClick={back}>
                  {t('Retour aux espaces')}
                </LinkButton>
              }
            />
          ) : (
            <LoadFailure title={t('L’espace n’a pas pu être chargé')} onRetry={load} />
          )}
        </Card>
      </div>
    );
  }

  const Edit = icons.edit;
  const Send = icons.send;
  const Del = icons.delete;
  const Add = icons.add;
  const Lock = icons.lock;
  const isOwner = space.myAccess === 'owner';
  const slug = space.publicationSlug;

  const newDocumentButton = space.canContribute ? (
    <LinkButton
      key="new-document"
      type="primary"
      icon={<Add size={iconDefaults.size} />}
      href={`/editeur/nouveau?spaceId=${id}`}
    >
      {t('Nouveau document')}
    </LinkButton>
  ) : null;

  // Clés explicites : `PageHeader` déroule les fragments, et deux fragments imbriqués donnaient la
  // même clé implicite (« .0 ») à leurs premiers enfants.
  const manageActions = space.canManage ? (
    <>
      <Button key="edit" icon={<Edit size={iconDefaults.size} />} onClick={() => setEditing(true)}>
        {t('Modifier')}
      </Button>
      {slug !== null ? (
        <Button
          key="unpublish"
          icon={<Lock size={iconDefaults.size} />}
          onClick={() =>
            confirm({
              title: t('Dépublier cet espace ?'),
              content: t('Le lien {path} cessera de fonctionner.', { path: publicPath(slug) }),
              okText: t('Dépublier'),
              onOk: unpublish,
            })
          }
        >
          {t('Dépublier')}
        </Button>
      ) : (
        <Button key="publish" icon={<Send size={iconDefaults.size} />} onClick={() => setPublishing(true)}>
          {t('Publier')}
        </Button>
      )}
      {isOwner && (
        <Button key="delete" danger icon={<Del size={iconDefaults.size} />} onClick={remove}>
          {t('Supprimer')}
        </Button>
      )}
    </>
  ) : null;

  const actions =
    newDocumentButton || manageActions ? (
      <>
        {newDocumentButton}
        {manageActions}
      </>
    ) : undefined;

  return (
    <div>
      <PageHeader
        title={space.label}
        breadcrumb={[...crumbRoot, { label: space.label }]}
        actions={actions}
      />

      {(staleFailed || loadError !== null) && <LoadFailure variant="inline" onRetry={load} />}
      {slug !== null && (
        <Alert
          type="success"
          showIcon
          style={{ marginBottom: spacing.lg }}
          message={<PublishedAddress slug={slug} />}
        />
      )}
      {publishWarning !== null && publishWarning > 0 && (
        <Alert
          type="warning"
          showIcon
          closable
          onClose={() => setPublishWarning(null)}
          style={{ marginBottom: spacing.lg }}
          message={tn(
            publishWarning,
            '1 document à confidentialité ne sera pas visible du public de la publication.',
            '{count} documents à confidentialité ne seront pas visibles du public de la publication.',
          )}
        />
      )}

      <Card style={{ marginBottom: spacing.lg }}>
        <Descriptions
          size="small"
          column={{ xs: 1, sm: 2, lg: 3 }}
          items={[
            { key: 'kind', label: t('Type'), children: <SpaceKindTag kind={space.kind} /> },
            { key: 'owner', label: t('Propriétaire'), children: space.ownerName ?? '—' },
            { key: 'access', label: t('Mon droit'), children: <AccessTag access={space.myAccess} /> },
            {
              key: 'pub',
              label: t('Publication'),
              children: <PublicationTag slug={space.publicationSlug} />,
            },
            { key: 'docs', label: t('Documents'), children: <DocumentCount value={space.documentCount} /> },
            { key: 'members', label: t('Membres'), children: format.number(space.memberCount) },
            ...(space.description
              ? [
                  {
                    key: 'desc',
                    label: t('Description'),
                    span: 'filled' as const,
                    children: space.description,
                  },
                ]
              : []),
          ]}
        />
      </Card>

      <Card className="da-flush-card" styles={{ body: { padding: 0 } }}>
        <Tabs
          // Les onglets sont bord à bord : la gouttière est portée par la barre et par ce qui
          // accompagne le tableau (voir `.da-flush-card`).
          style={{ margin: 0 }}
          tabBarStyle={{ marginBottom: 0, paddingInline: spacing.xl }}
          items={[
            {
              key: 'documents',
              label: t('Documents ({count})', { count: format.number(documents.length) }),
              children: (
                <>
                  {space.canContribute && documents.length > 0 && (
                    <div style={{ padding: `${spacing.lg}px ${spacing.xl}px` }}>
                      <Button
                        icon={<Add size={iconDefaults.size} />}
                        onClick={() => setAttaching(true)}
                      >
                        {t('Rattacher un document')}
                      </Button>
                    </div>
                  )}
                  {documents.length === 0 ? (
                    <EmptyState
                      compact
                      icon="document"
                      title={t('Aucun document')}
                      action={
                        space.canContribute ? (
                          <Button onClick={() => setAttaching(true)}>{t('Rattacher un document')}</Button>
                        ) : undefined
                      }
                    />
                  ) : (
                    <SpaceDocumentsTable
                      rows={documents}
                      loading={loading}
                      onDetach={space.canContribute ? detach : undefined}
                    />
                  )}
                </>
              ),
            },
            {
              key: 'members',
              label: t('Membres'),
              children: space.kind === 0 ? (
                <EmptyState
                  compact
                  icon="lock"
                  title={t('Un espace privé est réservé à son propriétaire.')}
                />
              ) : space.canManage ? (
                <MembersPanel
                  spaceId={id}
                  members={members}
                  onChanged={async () => {
                    try {
                      const fresh = await espacesApi.get(id);
                      setSpace(fresh);
                      setMembers(fresh.members);
                      setStaleFailed(false);
                    } catch {
                      setStaleFailed(true);
                    }
                  }}
                />
              ) : (
                <EmptyState
                  compact
                  icon="lock"
                  title={t('La liste des membres est réservée au propriétaire et aux membres en gestion.')}
                />
              ),
            },
          ]}
        />
      </Card>

      <SpaceFormModal
        open={editing}
        space={space}
        onClose={() => setEditing(false)}
        onSaved={() => {
          setEditing(false);
          void load();
        }}
      />
      <AttachModal
        open={attaching}
        attachedIds={documents.map((d) => d.documentId)}
        onClose={() => setAttaching(false)}
        onAttach={async (documentId) => {
          await espacesApi.attachDocument(id, documentId);
          notify.success(t('Document rattaché'));
          setAttaching(false);
          await reloadDocuments();
        }}
      />
      <PublishModal
        open={publishing}
        spaceKind={space.kind}
        onClose={() => setPublishing(false)}
        onPublish={async (slugInput) => {
          const res = await espacesApi.publish(id, slugInput);
          notify.success(t('Espace « {label} » publié', { label: space.label }));
          setPublishing(false);
          setPublishWarning(res.nonPublishableCount);
          await load();
        }}
      />
    </div>
  );
}

/** Bandeau « publié sous l'adresse … » : la phrase est traduite d'un bloc, le lien est inséré à la place de `{url}`. */
function PublishedAddress({ slug }: { slug: string }) {
  const { t } = useT();
  const MARK = '\u0000';
  const [before, after = ''] = t("Espace publié sous l'adresse {url}", { url: MARK }).split(MARK);
  return (
    <span>
      {before}
      <Link href={publicPath(slug)}>
        <code dir="ltr">{publicPath(slug)}</code>
      </Link>
      {after}
    </span>
  );
}

/**
 * Publication : le slug est facultatif (l'API en propose un depuis le libellé). Saisi, il suit la
 * règle du serveur (minuscules, chiffres, tirets) et se valide sous le champ ; une adresse déjà
 * prise (409) se dit au même endroit.
 */
function PublishModal({
  open,
  spaceKind,
  onClose,
  onPublish,
}: {
  open: boolean;
  spaceKind: number;
  onClose: () => void;
  onPublish: (slug?: string) => Promise<void>;
}) {
  const { t } = useT();
  const notify = useNotify();
  const [slug, setSlug] = useState('');
  const [saving, setSaving] = useState(false);
  /** Erreur de la règle d'adresse, une fois la saisie commencée ou l'envoi tenté. */
  const [touched, setTouched] = useState(false);
  /** Adresse refusée par le serveur (409) : dite sous le champ jusqu'à la prochaine frappe. */
  const [collision, setCollision] = useState(false);
  const ruleError = touched ? validateSlugT(slug, t) : null;
  const fieldError = ruleError ?? (collision ? slugCollisionMessage(t) : null);

  const submit = async () => {
    if (saving) return;
    setTouched(true);
    if (validateSlugT(slug, t) !== null) return;
    setSaving(true);
    try {
      await onPublish(slug.trim() || undefined);
      setSlug('');
      setTouched(false);
      setCollision(false);
    } catch (e) {
      // Un 409 sur une adresse saisie est une collision, sauf pour un espace privé (non publiable).
      if (e instanceof ApiError && e.status === 409 && slug.trim() && spaceKind !== 0) {
        setCollision(true);
      } else {
        notify.error(e, t('Publication impossible.'));
      }
    } finally {
      setSaving(false);
    }
  };
  return (
    <Modal
      open={open}
      title={t("Publier l'espace")}
      okText={t('Publier')}
      cancelText={t('Annuler')}
      confirmLoading={saving}
      onCancel={onClose}
      onOk={() => void submit()}
      destroyOnHidden
      afterClose={() => {
        setSlug('');
        setTouched(false);
        setCollision(false);
      }}
    >
      <Typography.Paragraph>
        {t(
          "Les documents de l'espace deviennent consultables en lecture seule par le public de la publication. Ceux dont la confidentialité est posée restent invisibles.",
        )}
      </Typography.Paragraph>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <FormField
          label={t('Adresse (facultative)')}
          help={t('Laissez vide pour la générer à partir du libellé.')}
          error={fieldError}
        >
          <Input
            autoFocus
            value={slug}
            onChange={(e) => {
              setSlug(e.target.value);
              setCollision(false);
            }}
            onBlur={() => setTouched(true)}
            maxLength={SLUG_MAX}
            placeholder={t('mon-espace')}
            addonBefore={<span dir="ltr">/espaces/publie/</span>}
            status={fieldError ? 'error' : undefined}
          />
        </FormField>
      </form>
    </Modal>
  );
}

/** Rattachement : recherche par libellé (recherche documentaire existante) puis sélection. */
function AttachModal({
  open,
  attachedIds,
  onClose,
  onAttach,
}: {
  open: boolean;
  attachedIds: number[];
  onClose: () => void;
  onAttach: (documentId: number) => Promise<void>;
}) {
  const { t } = useT();
  const notify = useNotify();
  const [selected, setSelected] = useState<number | undefined>();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) setSelected(undefined);
  }, [open]);

  const submit = async () => {
    if (selected === undefined || saving) return;
    setSaving(true);
    try {
      await onAttach(selected);
    } catch (e) {
      notify.error(e, t('Rattachement impossible.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      title={t('Rattacher un document')}
      okText={t('Rattacher')}
      cancelText={t('Annuler')}
      okButtonProps={{ disabled: selected === undefined }}
      confirmLoading={saving}
      onCancel={onClose}
      onOk={() => void submit()}
      destroyOnHidden
    >
      <label htmlFor="espace-doc-search" style={{ display: 'block', marginBottom: spacing.sm }}>
        {t('Rechercher un document par son libellé')}
      </label>
      <DocumentPicker
        id="espace-doc-search"
        autoFocus
        value={selected}
        onChange={setSelected}
        disabledIds={attachedIds}
      />
    </Modal>
  );
}

/** Membres : tableau, changement de droit, retrait, ajout d'un utilisateur ou d'un rôle. */
function MembersPanel({
  spaceId,
  members,
  onChanged,
}: {
  spaceId: number;
  members: GedSpaceMemberRow[];
  onChanged: () => Promise<void>;
}) {
  const { t } = useT();
  const notify = useNotify();
  const { confirm } = useConfirm();
  /** Identité de la session : retirer SA propre ligne demande confirmation. */
  const [myUserGroupId, setMyUserGroupId] = useState<number | null>(null);
  const [candidates, setCandidates] = useState<GedSpaceMemberCandidates | null>(null);
  const [candidatesFailed, setCandidatesFailed] = useState(false);
  /** Droit en cours d'enregistrement par membre : affiché à la place de celui du serveur, puis annulé en cas d'échec. */
  const [pendingPermission, setPendingPermission] = useState<Record<number, GedSpacePermission>>({});
  /** Membres dont un retrait est en cours (un seul appel par ligne). */
  const [removingIds, setRemovingIds] = useState<number[]>([]);
  const [granteeType, setGranteeType] = useState<'user' | 'role'>('user');
  const [granteeId, setGranteeId] = useState<number | undefined>();
  const [permission, setPermission] = useState<GedSpacePermission>(0);
  const [adding, setAdding] = useState(false);

  const loadCandidates = useCallback(async () => {
    setCandidatesFailed(false);
    try {
      setCandidates(await espacesApi.candidates());
    } catch {
      setCandidatesFailed(true);
    }
  }, []);

  useEffect(() => {
    void loadCandidates();
  }, [loadCandidates]);

  useEffect(() => {
    getMe()
      .then((me) => setMyUserGroupId(me.userGroupId ?? null))
      .catch(() => setMyUserGroupId(null));
  }, []);

  const Remove = icons.delete;
  const Add = icons.add;

  const add = async () => {
    if (granteeId === undefined) return;
    setAdding(true);
    try {
      await espacesApi.addMember(
        spaceId,
        granteeType === 'user'
          ? { userGroupId: granteeId, permission }
          : { roleId: granteeId, permission },
      );
      const added = granteeOptions.find((o) => o.value === granteeId)?.label;
      notify.success(added ? t('« {label} » ajouté à l’espace', { label: added }) : t('Membre ajouté'));
      setGranteeId(undefined);
      await onChanged();
    } catch (e) {
      notify.error(e, t('Ajout impossible.'));
    } finally {
      setAdding(false);
    }
  };

  const changePermission = async (m: GedSpaceMemberRow, p: GedSpacePermission) => {
    const key = m.gedSpaceMemberId;
    if (key in pendingPermission) return;
    setPendingPermission((cur) => ({ ...cur, [key]: p }));
    try {
      await espacesApi.updateMember(spaceId, key, p);
      notify.success(
        t('Droit de « {label} » : {permission}', {
          label: m.granteeLabel,
          permission: t(GED_SPACE_PERMISSION_LABELS[p]),
        }),
      );
    } catch (e) {
      notify.error(e, t('Modification impossible.'));
    }
    // Recharge dans tous les cas, puis lève l'attente : la valeur affichée revient à celle du
    // serveur (l'ancienne en cas d'échec).
    await onChanged();
    setPendingPermission((cur) => {
      const { [key]: _done, ...rest } = cur;
      return rest;
    });
  };

  const doRemove = async (m: GedSpaceMemberRow) => {
    const key = m.gedSpaceMemberId;
    if (removingIds.includes(key)) return;
    setRemovingIds((cur) => [...cur, key]);
    try {
      await espacesApi.removeMember(spaceId, key);
      notify.success(t('« {label} » retiré de l’espace', { label: m.granteeLabel }));
      await onChanged();
    } catch (e) {
      notify.error(e, t('Retrait impossible.'));
    } finally {
      setRemovingIds((cur) => cur.filter((x) => x !== key));
    }
  };

  /**
   * Retirer un membre se défait en l'ajoutant de nouveau : un clic. Sauf pour sa propre ligne :
   * on perdrait la gestion de l'espace et on ne pourrait pas se rajouter soi-même.
   */
  const removeMember = (m: GedSpaceMemberRow) => {
    if (m.granteeType === 'user' && myUserGroupId !== null && m.userGroupId === myUserGroupId) {
      confirm({
        title: t('Quitter cet espace ?'),
        content: t(
          'Vous retirez votre propre accès : vous perdrez la gestion de l’espace et ne pourrez pas vous y réinscrire vous-même.',
        ),
        okText: t('Quitter l’espace'),
        onOk: () => doRemove(m),
      });
      return;
    }
    void doRemove(m);
  };

  const columns: TableColumnsType<GedSpaceMemberRow> = [
    {
      title: t('Bénéficiaire'),
      dataIndex: 'granteeLabel',
      render: (v: string, m) => (
        <Space direction="vertical" size={0}>
          <span>{v}</span>
          <Typography.Text type="secondary">
            {m.granteeType === 'user' ? t('Utilisateur') : t('Rôle')}
          </Typography.Text>
        </Space>
      ),
    },
    {
      title: t('Droit'),
      dataIndex: 'permission',
      width: MID_FIELD,
      render: (p: GedSpacePermission, m) => (
        <Select<GedSpacePermission>
          value={pendingPermission[m.gedSpaceMemberId] ?? p}
          options={permissionOptions(t)}
          style={{ width: '100%' }}
          aria-label={t('Droit de {label}', { label: m.granteeLabel })}
          loading={m.gedSpaceMemberId in pendingPermission}
          disabled={m.gedSpaceMemberId in pendingPermission}
          onChange={(v) => void changePermission(m, v)}
        />
      ),
    },
    {
      title: t('Actions'),
      key: 'actions',
      width: ACTION_COL,
      render: (_, m) => (
        <Button
          style={ROW_ACTION_STYLE}
          danger
          icon={<Remove size={fontSize.base} />}
          aria-label={t('Retirer {label}', { label: m.granteeLabel })}
          loading={removingIds.includes(m.gedSpaceMemberId)}
          disabled={removingIds.includes(m.gedSpaceMemberId)}
          onClick={() => removeMember(m)}
        >
          {t('Retirer')}
        </Button>
      ),
    },
  ];

  const granteeOptions =
    granteeType === 'user'
      ? (candidates?.users ?? []).map((u) => ({
          value: u.userGroupId,
          label: `${u.fullName} (${u.username})`,
        }))
      : (candidates?.roles ?? []).map((r) => ({ value: r.roleId, label: r.label }));

  return (
    <div>
      <div style={{ padding: `${spacing.lg}px ${spacing.xl}px 0` }}>
        {candidatesFailed && (
          <LoadFailure
            variant="inline"
            title={t('La liste des utilisateurs et des rôles n’a pas pu être chargée.')}
            onRetry={loadCandidates}
          />
        )}
        <div
          style={{
            display: 'flex',
            gap: spacing.md,
            flexWrap: 'wrap',
            alignItems: 'flex-end',
            marginBottom: spacing.lg,
          }}
        >
          <div>
            <div id="espace-grantee-type" style={{ marginBottom: spacing.sm }}>
              {t('Ajouter')}
            </div>
            <Radio.Group
              aria-labelledby="espace-grantee-type"
              value={granteeType}
              onChange={(e) => {
                setGranteeType(e.target.value);
                setGranteeId(undefined);
              }}
              options={[
                { value: 'user', label: t('Un utilisateur') },
                { value: 'role', label: t('Un rôle') },
              ]}
            />
          </div>
          <Select
            showSearch
            optionFilterProp="label"
            aria-label={granteeType === 'user' ? t('Utilisateur à ajouter') : t('Rôle à ajouter')}
            placeholder={granteeType === 'user' ? t('Choisir un utilisateur') : t('Choisir un rôle')}
            style={{ flex: `1 1 ${MID_FIELD}px`, minWidth: SHORT_FIELD }}
            loading={candidates === null && !candidatesFailed}
            value={granteeId}
            onChange={setGranteeId}
            options={granteeOptions}
          />
          <Select<GedSpacePermission>
            aria-label={t('Droit accordé')}
            style={{ width: SHORT_FIELD }}
            value={permission}
            onChange={setPermission}
            options={permissionOptions(t)}
          />
          <Button
            icon={<Add size={iconDefaults.size} />}
            loading={adding}
            disabled={granteeId === undefined}
            onClick={add}
          >
            {t('Ajouter')}
          </Button>
        </div>
      </div>
      <Table<GedSpaceMemberRow>
        rowKey="gedSpaceMemberId"
        size="middle"
        columns={columns}
        dataSource={members}
        pagination={false}
        scroll={{ x: 'max-content' }}
        locale={{
          emptyText: (
            <EmptyState
              compact
              icon="users"
              title={t('Aucun membre')}
              action={
                <Typography.Text type="secondary">
                  {t('Seul le propriétaire accède à l’espace.')}
                </Typography.Text>
              }
            />
          ),
        }}
      />
    </div>
  );
}
