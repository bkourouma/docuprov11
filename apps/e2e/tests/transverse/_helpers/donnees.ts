/**
 * Données propres à un test, créées par l'API : comptes restreints et objets des routes dynamiques.
 * Aucun compte fixe de la pile n'est modifié.
 */
import fs from 'node:fs';
import path from 'node:path';
import { apiAs, loginApi, type ApiClient, type TestTenant } from '../../../support';

export interface Fournitures {
  api: ApiClient;
  operatorApi: ApiClient;
  secondTenant: TestTenant;
  uniq: (prefix?: string) => string;
}

export interface Compte {
  username: string;
  password: string;
  roleId: number;
  /** Jeton de session, pour `openPage({ as: { token } })`. */
  token: string;
}

/** Utilisateur neuf (rôle aux seuls menus donnés, profil propre), mot de passe personnel déjà posé. */
export async function creerCompte(api: ApiClient, uniq: Fournitures['uniq'], menuKeys: string[]): Promise<Compte> {
  const id = uniq('trv').toLowerCase();
  const role = await api.post<{ roleId: number }>('roles', { name: `Rôle ${id}`, menuKeys });
  const group = await api.post<{ groupId: number }>('users/groups/all', { name: `Profil ${id}` });
  const provisoire = 'E2e-Trv-2026';
  const password = 'E2e-Trv-2026-perso';
  await api.post('users', {
    username: id,
    firstName: 'Agent',
    lastName: id,
    password: provisoire,
    roleId: role.roleId,
    groupId: group.groupId,
  });
  const self = await apiAs(id, provisoire);
  try {
    await self.post('auth/change-password', { currentPassword: provisoire, newPassword: password });
  } finally {
    await self.dispose();
  }
  return { username: id, password, roleId: role.roleId, token: await loginApi(id, password) };
}

export async function creerCourrier({ api, uniq }: Fournitures): Promise<number> {
  const dest = await creerCompte(api, uniq, ['/courriers/controle']);
  const mail = await api.post<{ mailId: number }>('courriers/arrivee', {
    title: uniq('TRV courrier'),
    date: new Date().toISOString().slice(0, 10),
    destinataireRoleId: dest.roleId,
  });
  return mail.mailId;
}

/** Espace documentaire partagé (publiable). */
export async function creerEspace({ api, uniq }: Fournitures): Promise<number> {
  const space = await api.post<{ gedSpaceId: number }>('spaces', { label: uniq('TRV espace'), kind: 1 });
  return space.gedSpaceId;
}

export async function creerDocument(f: Fournitures): Promise<number> {
  const spaceId = await creerEspace(f);
  const doc = await f.api.post<{ documentId: number }>('collab/documents', { spaceId, label: f.uniq('TRV document') });
  return doc.documentId;
}

export async function creerPublication(f: Fournitures): Promise<string> {
  const spaceId = await creerEspace(f);
  const slug = f.uniq('trv-pub').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  await f.api.post(`spaces/${spaceId}/publish`, { slug });
  return slug;
}

export async function creerConnecteur({ api, uniq }: Fournitures): Promise<number> {
  const root = process.env.E2E_CONNECTOR_FS_ROOT;
  if (!root) throw new Error('[e2e] E2E_CONNECTOR_FS_ROOT absent : la pile n’a pas été préparée');
  const rootPath = path.join(root, uniq('trv'));
  fs.mkdirSync(rootPath, { recursive: true });
  const connector = await api.post<{ gedSourceConnectorId: number }>('ged/connectors', {
    label: uniq('TRV connecteur'),
    connectorType: 'filesystem',
    mode: 0,
    config: { rootPath },
  });
  return connector.gedSourceConnectorId;
}

/** Définition publiée à une seule étape de formulaire, confiée au lanceur. */
export async function creerDefinition({ api, uniq }: Fournitures): Promise<number> {
  const created = await api.post<{ definition: { wfDefinitionId: number } }>('workflows/definitions', {
    name: uniq('TRV workflow'),
    graph: {
      schemaVersion: 1,
      start: 'saisie',
      steps: [
        {
          key: 'saisie',
          name: 'Saisie de la demande',
          type: 'formulaire',
          assignee: { kind: 'initiator' },
          config: { fields: [{ key: 'objet', label: 'Objet', required: true }] },
          next: [],
        },
      ],
    },
  });
  const id = created.definition.wfDefinitionId;
  await api.post(`workflows/definitions/${id}/publish`, {});
  return id;
}

export async function creerInstance(f: Fournitures): Promise<string> {
  const definitionId = await creerDefinition(f);
  const instance = await f.api.post<{ wfInstanceId: string }>('workflows/instances', { definitionId });
  return instance.wfInstanceId;
}
