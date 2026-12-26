'use client';

import { useEffect, useState } from 'react';
import {
  Alert,
  Avatar,
  Button,
  Card,
  Col,
  Form,
  Input,
  Row,
  Space,
  Spin,
  Typography,
} from 'antd';
import { PageHeader } from '../components/PageHeader';
import { InfoCard, InfoRow } from '../components/InfoCard';
import { StateTag } from '../components/documents/shared';
import { icons } from '../theme/icons';
import { fontSize, space } from '../theme/tokens';
import { changeMyPassword, type MyProfile } from '../lib/auth';
import { getMyProfileWithTenant, type ProfileTenant } from '../lib/account-api';
import { errorMessage } from '../lib/api';
import { useT } from '../i18n/LocaleProvider';
import { LoadFailure } from '../components/LoadFailure';
import { useNotify } from '../components/feedback';
import { shouldShowRoleTag } from '../components/profile-tags';
import { IdentityBlock } from './IdentityBlock';
import { EmailProofBlock } from './EmailProofBlock';
import { showEmailProof } from './profil-logic';
import { newPasswordError } from '../login/password-policy';

const { Text } = Typography;

/** Largeur maximale de la colonne du formulaire — au-delà, la ligne devient trop longue. */
const FORM_MAX = 460;

interface PasswordForm {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

/** Initiales de l'avatar, mêmes règles que la barre supérieure. */
function initials(p: MyProfile): string {
  const base = p.fullName || `${p.firstName} ${p.lastName}`.trim() || p.username;
  const parts = base.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '?';
}

/** Valeur absente : un tiret cadratin plutôt qu'un vide, qui se lirait comme un défaut d'affichage. */
const orDash = (v: string | null | undefined) => (v?.trim() ? v : '—');

export default function ProfilPage() {
  const { t, tn, format } = useT();
  const notify = useNotify();
  const [form] = Form.useForm<PasswordForm>();
  const [profile, setProfile] = useState<(MyProfile & ProfileTenant) | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    void getMyProfileWithTenant()
      .then((p) => {
        if (!cancelled) setProfile(p);
      })
      .catch(() => {
        // Échec mémorisé : `profile` reste nul et l'écran affiche LoadFailure + « Réessayer ».
        if (!cancelled) setProfile(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const submit = async (v: PasswordForm) => {
    setSaving(true);
    try {
      await changeMyPassword(v.currentPassword, v.newPassword);
      notify.success(t('Mot de passe modifié.'));
      form.resetFields();
      // `mustChangePwd` est effacé côté serveur : l'alerte d'obligation doit disparaître aussi.
      setProfile((p) => (p ? { ...p, mustChangePwd: false } : p));
    } catch (e) {
      notify.error(errorMessage(e, t('Modification impossible.'), t));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div role="status" style={{ display: 'grid', placeItems: 'center', minHeight: 240 }}>
        <Spin tip={t('Chargement…')}>
          <div style={{ padding: 40 }} />
        </Spin>
      </div>
    );
  }

  if (!profile) {
    return (
      <div style={{ maxWidth: 1100 }}>
        <PageHeader title={t('Mon profil')} />
        <Card>
          <LoadFailure
            title={t('Le profil n’a pas pu être chargé')}
            onRetry={() => {
              setLoading(true);
              setAttempt((n) => n + 1);
            }}
          />
        </Card>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 1100 }}>
      <PageHeader title={t('Mon profil')} />

      {profile.mustChangePwd && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          message={t('Vous devez changer votre mot de passe')}
          description={t(
            'Le compte a été créé ou réinitialisé par un administrateur : choisissez un mot de passe personnel ci-dessous.',
          )}
        />
      )}

      {/* Bandeau d'identité : le nom, le compte, et les marqueurs qui changent ce que l'écran
          autorise (administrateur, compte désactivé). */}
      <Card style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', gap: space.lg, alignItems: 'center', flexWrap: 'wrap' }}>
          <Avatar
            size={64}
            style={{
              background: 'var(--ant-color-primary-bg)',
              color: 'var(--ant-color-primary)',
              fontSize: fontSize.lg,
              fontWeight: 600,
              flex: 'none',
            }}
          >
            {initials(profile)}
          </Avatar>
          <div style={{ minWidth: 0 }}>
            <Typography.Title level={4} style={{ margin: 0 }}>
              {orDash(profile.fullName)}
            </Typography.Title>
            <Text type="secondary" className="da-mono">
              {profile.username}
            </Text>
            <div style={{ marginTop: space.sm, display: 'flex', gap: space.sm, flexWrap: 'wrap' }}>
              {profile.isAdmin && <StateTag tone="brand">{t('Administrateur')}</StateTag>}
              {profile.role && shouldShowRoleTag(profile.isAdmin, profile.role.name) && (
                <StateTag tone="info">{profile.role.name}</StateTag>
              )}
              {profile.confidentialite ? (
                <StateTag tone="warning">
                  {t('Habilitation : {label}', { label: profile.confidentialite.label })}
                </StateTag>
              ) : (
                <StateTag tone="neutral">{t('Aucune habilitation')}</StateTag>
              )}
              {profile.isDisabled && <StateTag tone="danger">{t('Compte désactivé')}</StateTag>}
            </div>
          </div>
        </div>
      </Card>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            <InfoCard icon="users" title={t('Identité')}>
              <InfoRow label={t('Nom de famille')} value={orDash(profile.lastName)} />
              <InfoRow label={t('Prénom')} value={orDash(profile.firstName)} />
              <InfoRow label={t('Identifiant de connexion')} value={profile.username} />
              <InfoRow label={t('Matricule')} value={orDash(profile.matricule)} />
            </InfoCard>

            <IdentityBlock
              firstName={profile.firstName}
              lastName={profile.lastName}
              onSaved={(next) =>
                setProfile((p) => (p ? { ...p, firstName: next.firstName, lastName: next.lastName, fullName: next.fullName } : p))
              }
            />

            <InfoCard icon="mail" title={t('Contact')}>
              <InfoRow label={t('Adresse e-mail')} value={orDash(profile.email)} />
              <InfoRow label={t('Téléphone')} value={orDash(profile.phone)} />
            </InfoCard>

            {showEmailProof(profile.username) && <EmailProofBlock />}

            <InfoCard icon="lock" title={t('Compte')}>
              {profile.tenant && <InfoRow label={t('Organisation')} value={profile.tenant.name} />}
              <InfoRow
                label={t('Créé le')}
                value={format.dateTime(profile.createdAt)}
              />
              <InfoRow label={t('Statut')} value={profile.isDisabled ? t('Désactivé') : t('Actif')} />
              <InfoRow
                label={t('Changement de mot de passe')}
                value={profile.mustChangePwd ? t('Exigé à la prochaine connexion') : t('Non requis')}
              />
            </InfoCard>
          </Space>
        </Col>

        <Col xs={24} lg={12}>
          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            <InfoCard icon="roles" title={t('Droits')}>
              <InfoRow
                label={t('Rôle')}
                value={profile.role ? profile.role.name : t('Aucun rôle attribué')}
              />
              {profile.role?.description && (
                <InfoRow label={t('Description du rôle')} value={profile.role.description} />
              )}
              <InfoRow
                label={t('Rattachement organisationnel')}
                value={orDash(profile.role?.organigramme?.label)}
              />
              <InfoRow
                label={t('Menus accessibles')}
                value={
                  profile.isAdmin
                    ? t('Tous (administrateur)')
                    : tn(profile.menuCount, '{count} menu', '{count} menus')
                }
              />
              <InfoRow
                label={t('Profils')}
                value={
                  profile.groups.length === 0
                    ? '—'
                    : profile.groups
                        .map((g) => (g.isDefault ? t('{name} (par défaut)', { name: g.name }) : g.name))
                        .join(', ')
                }
              />
            </InfoCard>

            <InfoCard icon="lock" title={t('Habilitation de confidentialité')}>
              {/* Le rang explique CE QUE l'habilitation ouvre : sans lui, « Interne » ne dit pas
                  qu'un document « Confidentiel » restera invisible en recherche. */}
              <InfoRow
                label={t('Niveau')}
                value={profile.confidentialite ? profile.confidentialite.label : t('Aucun')}
              />
              <Text type="secondary" style={{ fontSize: fontSize.xs }}>
                {profile.isAdmin
                  ? t('Administrateur : tous les documents restent accessibles, quel que soit leur niveau.')
                  : profile.confidentialite
                    ? t(
                        "Vous accédez aux documents dont le niveau est inférieur ou égal à « {label} ». Les documents d'un niveau supérieur n'apparaissent pas en recherche.",
                        { label: profile.confidentialite.label },
                      )
                    : t('Sans habilitation, seuls les documents sans niveau de confidentialité vous sont accessibles.')}
              </Text>
            </InfoCard>

            <InfoCard icon="lock" title={t('Changer mon mot de passe')}>
              <Form<PasswordForm>
                form={form}
                layout="vertical"
                onFinish={(v) => void submit(v)}
                requiredMark
                style={{ maxWidth: FORM_MAX }}
              >
                <Form.Item
                  name="currentPassword"
                  label={t('Mot de passe actuel')}
                  rules={[{ required: true, message: t('Le mot de passe actuel est obligatoire') }]}
                >
                  <Input.Password autoComplete="current-password" />
                </Form.Item>
                <Form.Item
                  name="newPassword"
                  label={t('Nouveau mot de passe')}
                  rules={[
                    { required: true, message: t('Le nouveau mot de passe est obligatoire') },
                    {
                      validator: (_, value: string | undefined) => {
                        const problem = newPasswordError(value, t);
                        return problem ? Promise.reject(new Error(problem)) : Promise.resolve();
                      },
                    },
                  ]}
                >
                  <Input.Password autoComplete="new-password" />
                </Form.Item>
                <Form.Item
                  name="confirmPassword"
                  label={t('Confirmer le nouveau mot de passe')}
                  dependencies={['newPassword']}
                  rules={[
                    { required: true, message: t('La confirmation est obligatoire') },
                    // Confirmation vérifiée ICI : le serveur ne reçoit qu'un mot de passe, une
                    // faute de frappe passerait sinon inaperçue jusqu'à la prochaine connexion.
                    ({ getFieldValue }) => ({
                      validator: (_, value) =>
                        !value || getFieldValue('newPassword') === value
                          ? Promise.resolve()
                          : Promise.reject(new Error(t('Les deux saisies diffèrent'))),
                    }),
                  ]}
                >
                  <Input.Password autoComplete="new-password" />
                </Form.Item>
                <Button
                  type="primary"
                  htmlType="submit"
                  loading={saving}
                  icon={<icons.check size={16} />}
                >
                  {t('Modifier le mot de passe')}
                </Button>
              </Form>
            </InfoCard>
          </Space>
        </Col>
      </Row>
    </div>
  );
}
