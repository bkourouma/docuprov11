import type { Messages } from '../types';
import acquisition from './acquisition';
import admin from './admin';
import archives from './archives';
import assistant from './assistant';
import connecteurs from './connecteurs';
import courriers from './courriers';
import dashboards from './dashboards';
import design from './design';
import documents from './documents';
import editeur from './editeur';
import espaces from './espaces';
import gouvernance from './gouvernance';
import i18n from './i18n';
import intercalaires from './intercalaires';
import lib from './lib';
import login from './login';
import mail from './mail';
import profil from './profil';
import rechercheIa from './recherche-ia';
import search from './search';
import shared from './shared';
import shell from './shell';
import viewer from './viewer';
import tenantAdmin from './tenant-admin';
import tenantAuth from './tenant-auth';
import tenantPublic from './tenant-public';
import tenantUsers from './tenant-users';
import platformAdmin from './platform-admin';
import platformConsole from './platform-console';
import workflows from './workflows';

/**
 * Registre de TOUTES les zones. Chaque lot ne remplit que son (ou ses) fichier(s) de zone ;
 * ce fichier n'a pas à être modifié, sauf pour ajouter une zone.
 */
export const zones = {
  i18n,
  shared,
  shell,
  login,
  profil,
  lib,
  workflows,
  admin,
  courriers,
  archives,
  acquisition,
  intercalaires,
  connecteurs,
  gouvernance,
  dashboards,
  design,
  search,
  'recherche-ia': rechercheIa,
  espaces,
  editeur,
  documents,
  assistant,
  viewer,
  mail,
  'tenant-auth': tenantAuth,
  'tenant-public': tenantPublic,
  'tenant-users': tenantUsers,
  'tenant-admin': tenantAdmin,
  'platform-console': platformConsole,
  'platform-admin': platformAdmin,
} satisfies Record<string, Messages>;

export type ZoneName = keyof typeof zones;

/** Dictionnaire fusionné (clé = texte français). Un texte commun à deux zones doit avoir la même traduction. */
export const messages: Messages = Object.assign(Object.create(null) as Messages, ...Object.values(zones));
