'use client';

import { useCallback, useEffect, useState } from 'react';
import { App } from 'antd';
import type { Dayjs } from 'dayjs';
import { MailType } from '@archivage/types';
import { ApiError } from '../../lib/api';
import { getMe } from '../../lib/auth';
import { useConfirm, useNotify } from '../feedback';
import { ERROR_MESSAGE_DURATION_S } from '../notify-config';
import { useT } from '../../i18n/LocaleProvider';
import { personName } from './mailFormat';
import { imputationOutcomeMessage, summarizeImputations } from './mailErrors';
import {
  archiver,
  createInputation,
  dechargeCourrier,
  enregistrementReponse,
  fetchDocumentBlobUrl,
  getDocumentDetail,
  getMail,
  listActors,
  listDestinataireRoles,
  listInputationTypes,
  markTreated,
  removeInputation,
  treatOnRead,
  validationDG,
  type Actor,
  type DestinataireRole,
  type MailDetail,
} from '../../lib/courriers';

export type InputationType = { mailInputationTypeId: number; label: string; suivi: boolean };

export interface MailAction {
  key: string;
  label: string;
  type?: 'primary';
  run: () => Promise<unknown>;
  ok: string;
  /**
   * Présent pour une action qui ne peut pas être défaite depuis l'interface : l'écran passe par
   * `runAction`, qui demande confirmation (bouton « {okText} » / « Annuler ») avant d'exécuter.
   */
  confirm?: { title: string; content: string; okText: string };
}

/**
 * Logique partagée d'un courrier ouvert (§08) : chargement, aperçu du document, formulaire
 * d'imputation (rôle → porteurs), et actions de workflow contextuelles. Factorisée hors de
 * `MailViewer` (popup) pour être réutilisée telle quelle par la page complète de Contrôle — seule
 * la présentation (popup vs page) diffère entre les deux.
 *
 * `autoTreatOnOpen` reproduit la validation automatique à la lecture du parapheur (§03.1) : les
 * imputations de type « suivi » sont traitées à l'ouverture.
 *
 * `allowArchive` : l'archivage (§03.1) clôt le courrier. Il n'a de sens qu'en fin de chaîne — le
 * bureau d'ordre (§06) le masque, sans quoi on pourrait clore un courrier avant même son contrôle.
 */
export function useMailWorkflow({
  mailId,
  autoTreatOnOpen = false,
  allowArchive = true,
  onlyMyImputations = false,
  onChanged,
}: {
  mailId: number | null;
  autoTreatOnOpen?: boolean;
  allowArchive?: boolean;
  /** §08 : ne charger que mes imputations et celles que j'ai créées (sauf destinataire principal). */
  onlyMyImputations?: boolean;
  onChanged?: () => void;
}) {
  const notify = useNotify();
  const { message } = App.useApp();
  const confirm = useConfirm();
  const { t } = useT();
  const [mail, setMail] = useState<MailDetail | null>(null);
  // Vrai d'emblée quand un courrier est attendu : évite qu'une page pleine affiche « introuvable »
  // le temps que l'effet de chargement démarre (le popup, lui, monte toujours avec mailId=null).
  const [loading, setLoading] = useState(mailId != null);
  // Échec de la dernière lecture du courrier (`null` = pas d'échec). Un échec ne s'annonce jamais
  // « introuvable » : l'écran distingue `notFound` (404) d'une panne et propose `reload`.
  const [loadError, setLoadError] = useState<unknown>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const [viewerUrl, setViewerUrl] = useState<string | null>(null);
  const [viewerLoading, setViewerLoading] = useState(false);
  // Document affiché dans l'aperçu. `null` = le premier rattaché (comportement par défaut) ; un
  // id explicite quand l'utilisateur choisit une pièce dans l'onglet Fichiers.
  const [viewerDocumentId, setViewerDocumentId] = useState<number | null>(null);

  const [actors, setActors] = useState<Actor[]>([]);
  const [roles, setRoles] = useState<DestinataireRole[]>([]);
  const [types, setTypes] = useState<InputationType[]>([]);
  const [impOpen, setImpOpen] = useState(false);
  const [impRole, setImpRole] = useState<number | null>(null);
  const [impActors, setImpActors] = useState<number[]>([]);
  const [impType, setImpType] = useState<number | null>(null);
  const [impInstr, setImpInstr] = useState('');
  const [impDeadline, setImpDeadline] = useState<Dayjs | null>(null);

  // Identité effective (§08 acteur) : permet de savoir si l'utilisateur courant est l'auteur
  // d'une imputation donnée (seul habilité à la supprimer).
  const [currentUserGroupId, setCurrentUserGroupId] = useState<number | null>(null);

  // Lookups du panneau d'imputation (chargés une fois). Une liste de choix qui n'a pas pu se
  // charger le dit (`lookupsFailed`) et se relance (`reloadLookups`) : sans elle, le formulaire
  // d'imputation resterait bloqué sans un mot.
  const [lookupsFailed, setLookupsFailed] = useState(false);
  const reloadLookups = useCallback(async () => {
    setLookupsFailed(false);
    let failed = false;
    const [a, r, ty, me] = await Promise.all([
      listActors().catch(() => ((failed = true), [] as Actor[])),
      listDestinataireRoles().catch(() => ((failed = true), [] as DestinataireRole[])),
      listInputationTypes().catch(() => ((failed = true), [] as InputationType[])),
      getMe().catch(() => null),
    ]);
    setActors(a);
    setRoles(r);
    setTypes(ty);
    setCurrentUserGroupId(me?.userGroupId ?? null);
    setLookupsFailed(failed);
  }, []);
  useEffect(() => {
    void reloadLookups();
  }, [reloadLookups]);

  // Porteurs du rôle choisi (§08) : l'imputé se sélectionne parmi eux, pas dans tous les acteurs.
  const roleActors = impRole == null ? [] : actors.filter((a) => a.roleId === impRole);

  const load = useCallback(
    async (id: number) => {
      setLoading(true);
      try {
        setMail(await getMail(id, { onlyMyImputations }));
        setLoadError(null);
      } catch (e) {
        // On garde le courrier déjà affiché (s'il y en a un) : l'écran dit que l'actualisation a échoué.
        setLoadError(e);
      } finally {
        setLoading(false);
      }
    },
    [onlyMyImputations],
  );

  // Ouverture : charge le courrier, puis (parapheur) déclenche la validation automatique à la lecture.
  useEffect(() => {
    if (mailId == null) {
      setMail(null);
      setLoadError(null);
      setImpOpen(false);
      setImpRole(null);
      setImpActors([]);
      return;
    }
    let cancelled = false;
    void (async () => {
      if (autoTreatOnOpen) {
        await treatOnRead(mailId).catch(() => undefined);
      }
      if (!cancelled) await load(mailId);
    })();
    return () => {
      cancelled = true;
    };
  }, [mailId, autoTreatOnOpen, load]);

  // Document lié : aperçu best-effort de la pièce choisie, à défaut du 1er document rattaché
  // (binaire absent = placeholder, pas d'erreur).
  useEffect(() => {
    const documentId = viewerDocumentId ?? mail?.documents[0]?.document?.documentId;
    if (documentId == null) {
      setViewerUrl(null);
      return;
    }
    let cancelled = false;
    let created: string | null = null;
    setViewerLoading(true);
    void (async () => {
      try {
        const detail = await getDocumentDetail(documentId);
        const file = detail.currentVersion?.files[0];
        if (!file) return;
        const url = await fetchDocumentBlobUrl(documentId, file.fileId);
        if (cancelled) {
          if (url) URL.revokeObjectURL(url);
          return;
        }
        created = url;
        setViewerUrl(url);
      } catch {
        // aperçu indisponible : on laisse le placeholder
      } finally {
        if (!cancelled) setViewerLoading(false);
      }
    })();
    return () => {
      cancelled = true;
      if (created) URL.revokeObjectURL(created);
      setViewerUrl(null);
    };
  }, [mail?.documents, viewerDocumentId]);

  /** Relit le courrier (bouton « Réessayer » d'un échec de lecture). */
  const reload = useCallback(async () => {
    if (mailId != null) await load(mailId);
  }, [mailId, load]);

  /** Vrai quand le serveur répond 404 : le courrier n'existe pas (ou plus), par opposition à une panne. */
  const notFound = loadError instanceof ApiError && loadError.status === 404;

  /**
   * Exécute une action, dit le résultat en français et relit le courrier. Rend `true` si l'action a
   * abouti, `false` si elle a échoué (l'erreur est déjà dite) : l'appelant ne réinitialise sa saisie
   * qu'en cas de succès.
   */
  const act = useCallback(
    async (key: string, fn: () => Promise<unknown>, ok: string): Promise<boolean> => {
      if (mailId == null) return false;
      setBusy(key);
      try {
        await fn();
      } catch (e) {
        notify.error(e, t('Action impossible.'));
        setBusy(null);
        return false;
      }
      notify.success(ok);
      try {
        await load(mailId);
        onChanged?.();
      } finally {
        setBusy(null);
      }
      return true;
    },
    [mailId, load, notify, onChanged, t],
  );

  /**
   * Une imputation par destinataire. `allSettled` et non `all` : avec plusieurs destinataires, un
   * échec ne doit ni masquer celles déjà créées, ni les faire recréer au nouvel essai.
   *  - tout réussi : message de succès, formulaire vidé ;
   *  - échec partiel ou total : bilan, saisie conservée, et seuls les destinataires en échec
   *    restent sélectionnés ;
   *  - dès qu'au moins une imputation est créée, le courrier est relu pour la montrer.
   */
  const submitInputation = async () => {
    if (mailId == null || impActors.length === 0 || impType == null) return;
    const targets = [...impActors];
    setBusy('imputer');
    try {
      const results = await Promise.allSettled(
        targets.map((userGroupId) =>
          createInputation({
            mailId,
            userGroupId,
            mailInputationTypeId: impType,
            instructions: impInstr.trim() || undefined,
            deadline: impDeadline?.toISOString(),
          }),
        ),
      );
      const outcome = summarizeImputations(targets, results, t);
      const failure = imputationOutcomeMessage(outcome, t);
      if (failure) {
        void message[failure.level]({ content: failure.text, duration: ERROR_MESSAGE_DURATION_S });
        setImpActors(outcome.failedIds);
      } else {
        notify.success(targets.length > 1 ? t('Imputations créées.') : t('Imputation créée.'));
        setImpOpen(false);
        setImpRole(null);
        setImpActors([]);
        setImpType(null);
        setImpInstr('');
        setImpDeadline(null);
      }
      if (outcome.created > 0) {
        await load(mailId);
        onChanged?.();
      }
    } finally {
      setBusy(null);
    }
  };

  /**
   * Lance une action de `actions` : avec confirmation quand elle ne peut pas être défaite depuis
   * l'interface (`confirm`), en un clic sinon. À utiliser par tous les boutons d'action.
   */
  const runAction = (a: MailAction) => {
    if (!a.confirm) {
      void act(a.key, a.run, a.ok);
      return;
    }
    confirm.confirm({
      title: a.confirm.title,
      content: a.confirm.content,
      okText: a.confirm.okText,
      onOk: async () => {
        await act(a.key, a.run, a.ok);
      },
    });
  };

  const deleteImputation = (mailInputationId: number) =>
    act(
      `supprimer-${mailInputationId}`,
      () => removeInputation(mailInputationId),
      t('Imputation supprimée.'),
    );

  /**
   * Nom lisible d'un acteur (app_user_group) — le détail ne renvoie que son identifiant. On ne
   * garde que la personne : `Actor.label` est de la forme « Nom — Groupe », où le groupe ne sert
   * qu'à lever l'ambiguïté dans les listes de SÉLECTION. En affichage il n'apporte que du bruit.
   */
  const actorLabel = (userGroupId: number) =>
    personName(actors.find((a) => a.userGroupId === userGroupId)?.label ?? t('Acteur {id}', { id: userGroupId }));

  // Actions contextuelles (§03.2) : dépendent des drapeaux/dates du courrier. Le contrôle (§06)
  // n'y figure pas — il est automatique à la première imputation du destinataire.
  const actions: MailAction[] = mail
    ? (
        [
          mail.valider &&
            mail.dateTraited == null && {
              key: 'traiter',
              label: t('Marquer traité'),
              type: 'primary' as const,
              run: () => markTreated(mail.mailId),
              ok: t('Courrier traité.'),
            },
          mail.valider &&
            !mail.validationDG && {
              key: 'dg',
              label: t('Validation DG'),
              run: () => validationDG(mail.mailId),
              ok: t('Validation DG enregistrée.'),
              // Acte formel de la direction générale : aucun geste de l'interface ne l'annule.
              confirm: {
                title: t('Enregistrer la validation DG ?'),
                content: t('Cette validation ne pourra plus être retirée depuis l’application.'),
                okText: t('Valider'),
              },
            },
          mail.valider &&
            !mail.decharge &&
            mail.mailType === MailType.Depart && {
              key: 'decharge',
              label: t('Décharger'),
              run: () => dechargeCourrier(mail.mailId),
              ok: t('Courrier déchargé.'),
            },
          mail.valider &&
            !mail.enregistrementReponse && {
              key: 'reponse',
              label: t('Enregistrer la réponse'),
              run: () => enregistrementReponse(mail.mailId),
              ok: t('Réponse enregistrée.'),
            },
          allowArchive &&
            mail.dateTraited == null && {
              key: 'archiver',
              label: t('Archiver'),
              run: () => archiver(mail.mailId),
              ok: t('Courrier archivé.'),
              confirm: {
                title: t('Archiver ce courrier ?'),
                content: t('L’archivage clôt le courrier : il ne pourra plus être rouvert depuis l’application.'),
                okText: t('Archiver'),
              },
            },
        ] as Array<MailAction | false>
      ).filter((a): a is MailAction => a !== false)
    : [];

  return {
    mail,
    loading,
    /** Dernière erreur de lecture du courrier (`null` si aucune). Ne jamais l'afficher comme « introuvable » sauf `notFound`. */
    loadError,
    notFound,
    reload,
    /** Une des listes de choix de l'imputation (acteurs, rôles, types) n'a pas pu se charger. */
    lookupsFailed,
    reloadLookups,
    busy,
    viewerUrl,
    viewerLoading,
    viewerDocumentId,
    setViewerDocumentId,
    actors,
    roles,
    types,
    impOpen,
    setImpOpen,
    impRole,
    setImpRole,
    impActors,
    setImpActors,
    impType,
    setImpType,
    impInstr,
    setImpInstr,
    impDeadline,
    setImpDeadline,
    roleActors,
    act,
    runAction,
    submitInputation,
    deleteImputation,
    actorLabel,
    actions,
    currentUserGroupId,
  };
}
