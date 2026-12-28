'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Button, Form, Input, Result, Spin, Typography } from 'antd';
import { PublicShell } from '../components/PublicShell';
import { useT } from '../i18n/LocaleProvider';
import {
  acceptInvitationAuthenticated,
  acceptInvitationNewAccount,
  createOnceGuard,
  inlineLoginErrorMessage,
  inspectInvitation,
  invitationErrorMessage,
  loginForInvitation,
  switchTenantWith,
  takeLinkToken,
  type InvitationInspection,
} from '../lib/account-api';
import { openSession, reloadInto } from '../lib/tenant-session';
import { ApiError } from '../lib/api';
import { FirstLoginStep } from '../login/FirstLoginStep';
import {
  AFTER_ACCEPT_PATH,
  NEW_ACCOUNT_REDIRECT_DELAY_MS,
  existingAccountFailure,
  existingLoginStep,
  hasErrors,
  joinedDecision,
  newAccountFailure,
  sessionDecision,
  stateFromInspection,
  stateFromInspectionError,
  suggestedUsername,
  validateInlineLogin,
  validateNewAccount,
  type InvitationState,
  type NewAccountErrors,
} from './accept-invitation-logic';

type Arrival = { kind: 'session'; notice: 'group' } | { kind: 'login' };

export default function AcceptInvitationPage() {
  const { t } = useT();
  const [state, setState] = useState<InvitationState>({ kind: 'loading' });
  const [token, setToken] = useState<string | null>(null);
  const [arrival, setArrival] = useState<Arrival | null>(null);
  // Le mode strict exécute l'effet deux fois : l'inspection part une seule fois par chargement.
  const once = useRef<ReturnType<typeof createOnceGuard> | null>(null);

  const inspect = useCallback((value: string) => {
    setState({ kind: 'loading' });
    inspectInvitation(value)
      .then((raw) => setState(stateFromInspection(raw)))
      .catch((e: unknown) => setState(stateFromInspectionError(e)));
  }, []);

  useEffect(() => {
    once.current ??= createOnceGuard();
    once.current(() => {
      const value = takeLinkToken(window);
      setToken(value);
      if (value === null) setState({ kind: 'invalid' });
      else inspect(value);
    });
  }, [inspect]);

  const title = t('Invitation');

  if (arrival) {
    return <ArrivalView arrival={arrival} />;
  }

  return (
    <PublicShell title={title}>
      {state.kind === 'loading' && (
        <div role="status" style={{ display: 'grid', placeItems: 'center', minHeight: 120 }}>
          <Spin tip={t('Vérification du lien…')}>
            <div style={{ padding: 32 }} />
          </Spin>
        </div>
      )}
      {state.kind === 'invalid' && (
        <Result
          status="warning"
          title={t('Ce lien n’est plus valable. Demandez-en un nouveau à votre administrateur.')}
          extra={<a href="/login">{t('Aller à la connexion')}</a>}
        />
      )}
      {state.kind === 'unavailable' && (
        <Result
          status="error"
          title={t('Le service ne répond pas. Réessayez dans un instant.')}
          extra={
            <Button type="primary" onClick={() => token && inspect(token)}>
              {t('Réessayer')}
            </Button>
          }
        />
      )}
      {state.kind === 'new' && token && (
        <NewAccountForm
          info={state.info}
          token={token}
          onSwitchExisting={() => setState({ kind: 'existing', info: { ...state.info, accountExists: true } })}
          onInvalid={() => setState({ kind: 'invalid' })}
          onArrived={setArrival}
        />
      )}
      {state.kind === 'existing' && token && (
        <ExistingAccountFlow
          info={state.info}
          token={token}
          onInvalid={() => setState({ kind: 'invalid' })}
          onArrived={setArrival}
        />
      )}
    </PublicShell>
  );
}

function InvitationSummary({ info }: { info: InvitationInspection }) {
  const { t } = useT();
  return (
    <div style={{ marginBottom: 16 }}>
      <Typography.Paragraph style={{ marginBottom: 4 }}>
        {t('Vous êtes invité à rejoindre l’organisation « {name} ».', { name: info.tenantName })}
      </Typography.Paragraph>
      <Typography.Text type="secondary">
        {t('Adresse invitée : {email}', { email: info.email })}
      </Typography.Text>
    </div>
  );
}

function NewAccountForm({
  info,
  token,
  onSwitchExisting,
  onInvalid,
  onArrived,
}: {
  info: InvitationInspection;
  token: string;
  onSwitchExisting: () => void;
  onInvalid: () => void;
  onArrived: (a: Arrival) => void;
}) {
  const { t, tn } = useT();
  const [values, setValues] = useState({ firstName: '', lastName: '', password: '', confirmation: '' });
  const [errors, setErrors] = useState<NewAccountErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  const set = (key: keyof typeof values) => (e: { target: { value: string } }) =>
    setValues((v) => ({ ...v, [key]: e.target.value }));

  const submit = async () => {
    if (busyRef.current) return;
    const found = validateNewAccount(values, t);
    setErrors(found);
    setSubmitError(null);
    if (hasErrors(found)) return;
    busyRef.current = true;
    setBusy(true);
    try {
      const raw = await acceptInvitationNewAccount({
        token,
        firstName: values.firstName.trim(),
        lastName: values.lastName.trim(),
        password: values.password,
      });
      const decision = sessionDecision(raw);
      if (decision.action === 'open') {
        openSession(decision.token, { canOpenPlatform: decision.canOpenPlatform });
        // Aucun groupe n'est affecté à un nouveau compte : l'avis ci-dessous le dit avant la redirection.
        onArrived({ kind: 'session', notice: 'group' });
      } else {
        onArrived({ kind: 'login' });
      }
    } catch (e) {
      const failure = newAccountFailure(e);
      if (failure.kind === 'switch-existing') onSwitchExisting();
      else if (failure.kind === 'invalid') onInvalid();
      else setSubmitError(invitationErrorMessage(e, t, tn));
      busyRef.current = false;
      setBusy(false);
    }
  };

  return (
    <>
      <InvitationSummary info={info} />
      <Typography.Paragraph type="secondary">
        {t('Créez votre compte pour rejoindre l’organisation.')}
      </Typography.Paragraph>
      {submitError && <Alert type="error" showIcon message={submitError} style={{ marginBottom: 16 }} />}
      <Form layout="vertical" onFinish={() => void submit()} requiredMark={false} autoComplete="off">
        <Form.Item htmlFor="invite-first-name" label={t('Prénom')} validateStatus={errors.firstName ? 'error' : undefined} help={errors.firstName}>
          <Input id="invite-first-name" value={values.firstName} onChange={set('firstName')} autoComplete="given-name" maxLength={50} autoFocus />
        </Form.Item>
        <Form.Item htmlFor="invite-last-name" label={t('Nom de famille')} validateStatus={errors.lastName ? 'error' : undefined} help={errors.lastName}>
          <Input id="invite-last-name" value={values.lastName} onChange={set('lastName')} autoComplete="family-name" maxLength={50} />
        </Form.Item>
        <Form.Item htmlFor="invite-password" label={t('Mot de passe')} validateStatus={errors.password ? 'error' : undefined} help={errors.password}>
          <Input.Password id="invite-password" value={values.password} onChange={set('password')} autoComplete="new-password" />
        </Form.Item>
        <Form.Item
          htmlFor="invite-confirmation"
          label={t('Confirmer le mot de passe')}
          validateStatus={errors.confirmation ? 'error' : undefined}
          help={errors.confirmation}
        >
          <Input.Password id="invite-confirmation" value={values.confirmation} onChange={set('confirmation')} autoComplete="new-password" />
        </Form.Item>
        <Button type="primary" htmlType="submit" block loading={busy}>
          {t('Créer mon compte et rejoindre')}
        </Button>
      </Form>
    </>
  );
}

function ExistingAccountFlow({
  info,
  token,
  onInvalid,
  onArrived,
}: {
  info: InvitationInspection;
  token: string;
  onInvalid: () => void;
  onArrived: (a: Arrival) => void;
}) {
  const { t, tn } = useT();
  const [values, setValues] = useState({ username: suggestedUsername(info), password: '' });
  const [errors, setErrors] = useState<Partial<Record<'username' | 'password', string>>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [alreadyMember, setAlreadyMember] = useState(false);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  // Mot de passe provisoire : aucune session tant qu'il n'est pas changé ; jeton et mot de passe
  // saisi ne vivent qu'en mémoire.
  const [pending, setPending] = useState<{ token: string; password: string; canOpenPlatform: boolean } | null>(null);

  const enter = (session: string, canOpenPlatform: boolean) => {
    openSession(session, { canOpenPlatform });
    reloadInto(AFTER_ACCEPT_PATH);
  };

  const submit = async () => {
    if (busyRef.current) return;
    const found = validateInlineLogin(values, t);
    setErrors(found);
    setSubmitError(null);
    setAlreadyMember(false);
    if (hasErrors(found)) return;
    busyRef.current = true;
    setBusy(true);
    // Étape en cours : une connexion refusée et un échec d'acceptation n'ont pas les mêmes messages.
    let stage: 'login' | 'accept' = 'login';
    // Vrai quand le document s'en va : le bouton reste occupé, l'invitation n'est pas renvoyée.
    let leaving = false;
    try {
      const raw = await loginForInvitation(values.username.trim(), values.password.trim());
      const step = existingLoginStep(raw);
      if (step.kind === 'refused') {
        setSubmitError(t('Cette connexion ne permet pas d’accepter l’invitation. Utilisez le compte de l’adresse invitée.'));
        return;
      }
      stage = 'accept';
      // Jetons gardés en mémoire le temps du parcours seulement : rien n'est posé dans le navigateur avant la fin.
      const joined = await acceptInvitationAuthenticated(step.token, token);
      const switched = await switchTenantWith(step.token, joined.tenant.tenantId);
      const decision = joinedDecision(raw, switched);
      if (decision.action === 'change-password') {
        setPending({
          token: decision.token,
          password: values.password.trim(),
          canOpenPlatform: decision.canOpenPlatform,
        });
        return;
      }
      if (decision.action === 'open') {
        leaving = true;
        enter(decision.token, decision.canOpenPlatform);
        return;
      }
      onArrived({ kind: 'login' });
    } catch (e) {
      if (stage === 'accept') {
        if (existingAccountFailure(e).kind === 'invalid') {
          onInvalid();
          return;
        }
        if (e instanceof ApiError && e.code === 'ALREADY_MEMBER') setAlreadyMember(true);
        setSubmitError(invitationErrorMessage(e, t, tn));
      } else {
        setSubmitError(inlineLoginErrorMessage(e, t, tn));
      }
    } finally {
      if (!leaving) {
        busyRef.current = false;
        setBusy(false);
      }
    }
  };

  if (pending) {
    return (
      <FirstLoginStep
        accessToken={pending.token}
        provisionalPassword={pending.password}
        onDone={() => enter(pending.token, pending.canOpenPlatform)}
        onCancel={() => reloadInto('/login')}
      />
    );
  }

  return (
    <>
      <InvitationSummary info={info} />
      <Typography.Paragraph type="secondary">
        {t('Un compte existe déjà pour cette adresse. Connectez-vous avec ce compte pour rejoindre l’organisation.')}
      </Typography.Paragraph>
      {submitError && (
        <Alert
          type="error"
          showIcon
          message={submitError}
          description={alreadyMember ? <a href="/login">{t('Aller à la connexion')}</a> : undefined}
          style={{ marginBottom: 16 }}
        />
      )}
      <Form layout="vertical" onFinish={() => void submit()} requiredMark={false} autoComplete="off">
        <Form.Item htmlFor="invite-login-username" label={t('Nom d’utilisateur')} validateStatus={errors.username ? 'error' : undefined} help={errors.username}>
          <Input
            id="invite-login-username"
            value={values.username}
            onChange={(e) => setValues((v) => ({ ...v, username: e.target.value }))}
            autoComplete="username"
            autoFocus
          />
        </Form.Item>
        <Form.Item htmlFor="invite-login-password" label={t('Mot de passe')} validateStatus={errors.password ? 'error' : undefined} help={errors.password}>
          <Input.Password
            id="invite-login-password"
            value={values.password}
            onChange={(e) => setValues((v) => ({ ...v, password: e.target.value }))}
            autoComplete="current-password"
          />
        </Form.Item>
        <Button type="primary" htmlType="submit" block loading={busy}>
          {t('Se connecter et rejoindre')}
        </Button>
      </Form>
    </>
  );
}

/** Écran d'arrivée : avis de quelques secondes (nouveau compte sans groupe), puis tableau de bord. */
function ArrivalView({ arrival }: { arrival: Arrival }) {
  const { t } = useT();

  useEffect(() => {
    if (arrival.kind !== 'session') return undefined;
    const timer = window.setTimeout(() => reloadInto(AFTER_ACCEPT_PATH), NEW_ACCOUNT_REDIRECT_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [arrival]);

  if (arrival.kind === 'login') {
    return (
      <PublicShell title={t('Invitation')}>
        <Result
          status="success"
          title={t('Votre compte est prêt. Connectez-vous pour continuer.')}
          extra={
            <Button type="primary" href="/login">
              {t('Aller à la connexion')}
            </Button>
          }
        />
      </PublicShell>
    );
  }
  return (
    <PublicShell title={t('Invitation')}>
      <Result
        status="success"
        title={t('Bienvenue ! Votre compte est créé.')}
        subTitle={t(
          'Votre administrateur doit vous affecter à un groupe pour que vous accédiez aux documents. Vous allez être redirigé dans quelques secondes.',
        )}
        extra={
          <Button type="primary" onClick={() => reloadInto(AFTER_ACCEPT_PATH)}>
            {t('Continuer')}
          </Button>
        }
      />
    </PublicShell>
  );
}
