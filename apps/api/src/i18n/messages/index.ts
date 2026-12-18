import type { Messages } from '../types';
import ai from './ai';
import archives from './archives';
import assistant from './assistant';
import auth from './auth';
import collab from './collab';
import common from './common';
import connectors from './connectors';
import courriers from './courriers';
import documents from './documents';
import exportsZone from './exports';
import governance from './governance';
import mailer from './mailer';
import membershipAccount from './membership-account';
import membershipInvitations from './membership-invitations';
import membershipUsers from './membership-users';
import notifications from './notifications';
import platform from './platform';
import referentials from './referentials';
import spaces from './spaces';
import workflows from './workflows';

/**
 * Registre de TOUTES les zones. Chaque lot ne remplit que son fichier de zone (un par zone, pour
 * éviter les conflits de fusion) ; ce fichier n'a pas à être modifié, sauf pour ajouter une zone.
 */
export const zones = {
  common,
  workflows,
  connectors,
  assistant,
  ai,
  governance,
  courriers,
  documents,
  spaces,
  collab,
  referentials,
  archives,
  auth,
  mailer,
  exports: exportsZone,
  notifications,
  platform,
  membershipUsers,
  membershipInvitations,
  membershipAccount,
} satisfies Record<string, Messages>;

export type ZoneName = keyof typeof zones;

/** Dictionnaire fusionné (clé = texte français). Un texte commun à deux zones doit avoir la même traduction. */
export const messages: Messages = Object.assign(Object.create(null) as Messages, ...Object.values(zones));
