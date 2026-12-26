/**
 * Jeux de données jumeaux de deux organisations : un document, un document texte, deux courriers
 * (un en cours, un archivé), un espace publié et un workflow publié, tous reconnaissables à un
 * marqueur propre à l'organisation. Les tests d'étanchéité comparent ce que chacune voit.
 */
import type { APIResponse } from '@playwright/test';
import { uniq } from '../../../fixtures';
import {
  createApiClient,
  createSharedAccount,
  createTenant,
  loginApi,
  type ApiClient,
  type MailClient,
  type TestTenant,
  type UploadFile,
} from '../../../support';

/** Identifiants des objets d'une organisation. */
export interface ObjectIds {
  document: number;
  version: number;
  file: number;
  scan: number;
  text: number;
  mail: number;
  closedMail: number;
  space: number;
  workflow: number;
}

/** Libellés affichés à l'écran ; tous contiennent le marqueur. */
export interface ObjectLabels {
  document: string;
  text: string;
  mail: string;
  closedMail: string;
  space: string;
  workflow: string;
}

export interface IsolatedTenant {
  tenantId: number;
  name: string;
  /** Session de l'administrateur, pour ouvrir un écran sans nouvelle connexion. */
  token: string;
  /** Client REST de l'administrateur (à libérer par `closeTenants`). */
  api: ApiClient;
  /** Texte présent dans chaque libellé de l'organisation, et nulle part ailleurs. */
  marker: string;
  /** Adresse de publication de l'espace. */
  slug: string;
  ids: ObjectIds;
  labels: ObjectLabels;
}

interface TenantAccess {
  tenantId: number;
  name: string;
  username: string;
  password: string;
}

/** Plus grand identifiant accepté par l'API : aucun objet ne le porte. */
const UNUSED_ID = 2_147_483_647;

/** Identifiants qui ne désignent rien, pour comparer deux réponses « introuvable ». */
export const UNUSED_IDS: ObjectIds = {
  document: UNUSED_ID,
  version: UNUSED_ID,
  file: UNUSED_ID,
  scan: UNUSED_ID,
  text: UNUSED_ID,
  mail: UNUSED_ID,
  closedMail: UNUSED_ID,
  space: UNUSED_ID,
  workflow: UNUSED_ID,
};

/** PDF valide d'une page qui affiche `text` (ASCII). */
function minimalPdf(text: string): Buffer {
  const content = `BT /F1 12 Tf 10 50 Td (${text}) Tj ET`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 100] /Contents 4 0 R ' +
      '/Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${Buffer.byteLength(content, 'latin1')} >>\nstream\n${content}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let out = '%PDF-1.4\n';
  const offsets: number[] = [];
  objects.forEach((body, index) => {
    offsets.push(Buffer.byteLength(out, 'latin1'));
    out += `${index + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xrefAt = Buffer.byteLength(out, 'latin1');
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) out += `${String(offset).padStart(10, '0')} 00000 n \n`;
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefAt}\n%%EOF\n`;
  return Buffer.from(out, 'latin1');
}

function pdfFile(marker: string): UploadFile {
  return { name: `${marker}.pdf`, mimeType: 'application/pdf', buffer: minimalPdf(marker) };
}

const today = () => new Date().toISOString().slice(0, 10);

/** Workflow publiable le plus court : un formulaire confié au lanceur. */
const FORM_GRAPH = {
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
};

/**
 * Session d'un administrateur capable de créer : espaces, workflows et courriers de départ portent
 * un auteur, donc exigent un profil par défaut. Son absence est un défaut du produit : on le signale.
 */
async function openAuthorSession(access: TenantAccess): Promise<{ token: string; api: ApiClient }> {
  const token = await loginApi(access.username, access.password, { tenantId: access.tenantId });
  const api = await createApiClient({ token });
  const me = await api.get<{ userGroupId: number | null }>('auth/me');
  if (me.userGroupId == null) {
    await api.dispose();
    throw new Error(`[e2e] administrateur sans profil par défaut dans l'organisation ${access.name}`);
  }
  return { token, api };
}

/** Crée un espace partagé et le publie à l'adresse donnée. */
export async function createPublishedSpace(api: ApiClient, label: string, slug: string): Promise<number> {
  const { gedSpaceId } = await api.post<{ gedSpaceId: number }>('spaces', { label, kind: 1 });
  await api.post(`spaces/${gedSpaceId}/publish`, { slug });
  return gedSpaceId;
}

async function createObjects(
  api: ApiClient,
  marker: string,
): Promise<{ ids: ObjectIds; labels: ObjectLabels }> {
  const labels: ObjectLabels = {
    document: `Document ${marker}`,
    text: `Texte ${marker}`,
    mail: `Courrier ${marker}`,
    closedMail: `Courrier clos ${marker}`,
    space: `Espace ${marker}`,
    workflow: `Workflow ${marker}`,
  };

  const space = await createPublishedSpace(api, labels.space, marker);

  // Un PDF entre par la file des documents scannés ; le départ qui le joint en fait un document.
  const { mailScannedDocumentId: scan } = await api.upload<{ mailScannedDocumentId: number }>(
    'courriers/documents-scannes',
    { file: pdfFile(marker), fields: { machineName: 'e2e-etancheite' } },
  );
  const { mailId: mail } = await api.post<{ mailId: number }>('courriers/depart', {
    title: labels.mail,
    date: today(),
    scannedDocumentId: scan,
  });
  const { documentId } = await api.get<{ documentId: number | null }>(`courriers/documents-scannes/${scan}`);
  if (documentId === null) throw new Error(`Le scan ${scan} n'est pas devenu un document`);
  // La recherche ne porte que sur les documents validés à l'indexation.
  await api.patch(`documents/${documentId}/indexation`, { label: labels.document, validate: true });
  await api.post(`spaces/${space}/documents`, { documentId });
  const [version] = await api.get<Array<{ documentVersionId: number; files: Array<{ fileId: number }> }>>(
    `documents/${documentId}/versions`,
  );
  const file = version?.files[0];
  if (!version || !file) throw new Error(`Le document ${documentId} n'a pas de fichier`);

  // L'archivage range le courrier dans la recherche et prévient son émetteur (une notification).
  const { mailId: closedMail } = await api.post<{ mailId: number }>('courriers/depart', {
    title: labels.closedMail,
    date: today(),
  });
  await api.post(`courriers/${closedMail}/archiver`, {});

  const { documentId: text } = await api.post<{ documentId: number }>('collab/documents', {
    spaceId: space,
    label: labels.text,
  });

  const { definition } = await api.post<{ definition: { wfDefinitionId: number } }>('workflows/definitions', {
    name: labels.workflow,
    graph: FORM_GRAPH,
  });
  await api.post(`workflows/definitions/${definition.wfDefinitionId}/publish`, {});

  return {
    labels,
    ids: {
      document: documentId,
      version: version.documentVersionId,
      file: file.fileId,
      scan,
      text,
      mail,
      closedMail,
      space,
      workflow: definition.wfDefinitionId,
    },
  };
}

async function populate(access: TenantAccess): Promise<IsolatedTenant> {
  const session = await openAuthorSession(access);
  const marker = uniq('iso');
  const objects = await createObjects(session.api, marker);
  return { tenantId: access.tenantId, name: access.name, marker, slug: marker, ...session, ...objects };
}

/** Deux organisations garnies, chacune avec son administrateur. */
export async function createIsolatedPair(operator: ApiClient): Promise<[IsolatedTenant, IsolatedTenant]> {
  const access = (tenant: TestTenant): TenantAccess => ({ tenantId: tenant.tenantId, name: tenant.name, ...tenant.admin });
  const first = await populate(access(await createTenant(operator)));
  const second = await populate(access(await createTenant(operator)));
  return [first, second];
}

/** Deux organisations garnies, administrées par un même compte (vrai parcours d'invitation). */
export async function createSharedAccountPair(
  operator: ApiClient,
  mails: MailClient,
): Promise<[IsolatedTenant, IsolatedTenant]> {
  const tenants = [await createTenant(operator), await createTenant(operator)] as const;
  const admins = await Promise.all(tenants.map((tenant) => createApiClient({ token: tenant.token })));
  let account: { email: string; password: string };
  try {
    account = await createSharedAccount(admins, mails);
  } finally {
    await Promise.all(admins.map((admin) => admin.dispose()));
  }
  const access = ({ tenantId, name }: TestTenant): TenantAccess => ({
    tenantId,
    name,
    username: account.email,
    password: account.password,
  });
  return [await populate(access(tenants[0])), await populate(access(tenants[1]))];
}

export async function closeTenants(...tenants: IsolatedTenant[]): Promise<void> {
  await Promise.all(tenants.map((tenant) => tenant.api.dispose()));
}

// ───────────────────────────────────────────────────────────────────────────────── écrans

export interface ListScreen {
  path: string;
  label: string;
}

/** Listes où l'organisation retrouve ses propres objets. */
export function listScreens(tenant: IsolatedTenant): ListScreen[] {
  const { labels, ids } = tenant;
  return [
    { path: '/search', label: labels.document },
    { path: `/espaces/${ids.space}`, label: labels.document },
    { path: '/courriers/suivi', label: labels.mail },
    { path: '/courriers/recherche', label: labels.closedMail },
    { path: '/espaces', label: labels.space },
    { path: '/workflows/conception', label: labels.workflow },
    { path: '/workflows/lancer', label: labels.workflow },
  ];
}

export interface ObjectScreen {
  path: string;
  /** Texte affiché quand l'objet s'ouvre. */
  label: string;
  /** Texte affiché quand il est introuvable. */
  notFound: string;
}

/** Adresse directe de chaque objet de l'organisation. */
export function objectScreens(tenant: IsolatedTenant): ObjectScreen[] {
  const { labels, ids } = tenant;
  return [
    { path: `/documents/${ids.document}`, label: labels.document, notFound: 'Document introuvable' },
    { path: `/editeur/${ids.text}`, label: labels.text, notFound: 'Document inaccessible' },
    { path: `/courriers/suivi/${ids.mail}`, label: labels.mail, notFound: 'Courrier introuvable' },
    {
      path: `/courriers/recherche/${ids.closedMail}`,
      label: labels.closedMail,
      notFound: 'Courrier introuvable',
    },
    {
      path: `/espaces/${ids.space}`,
      label: labels.space,
      notFound: 'Cet espace est introuvable ou inaccessible.',
    },
    {
      path: `/espaces/publie/${tenant.slug}`,
      label: labels.space,
      notFound: 'Cet espace n’existe pas ou n’est plus publié.',
    },
    {
      path: `/workflows/conception/${ids.workflow}`,
      label: labels.workflow,
      notFound: 'Ce workflow est introuvable ou n’est plus accessible.',
    },
  ];
}

// ──────────────────────────────────────────────────────────────────────────────────── API

export type ObjectRoute = (ids: ObjectIds) => string;

/** Lectures d'un objet par son identifiant : 200 pour l'organisation qui le détient. */
export const DETAIL_ROUTES: ObjectRoute[] = [
  (ids) => `documents/${ids.document}`,
  (ids) => `documents/${ids.document}/permissions`,
  (ids) => `documents/${ids.document}/life-cycle`,
  (ids) => `documents/${ids.document}/history`,
  (ids) => `documents/${ids.document}/integrity`,
  (ids) => `documents/${ids.document}/seal`,
  (ids) => `documents/${ids.document}/lendings`,
  (ids) => `documents/${ids.document}/confidentialite`,
  (ids) => `documents/${ids.document}/scanning`,
  (ids) => `collab/documents/${ids.text}/session`,
  (ids) => `courriers/${ids.mail}`,
  (ids) => `courriers/documents-scannes/${ids.scan}`,
  (ids) => `spaces/${ids.space}`,
  (ids) => `spaces/${ids.space}/documents`,
  (ids) => `spaces/${ids.space}/members`,
  (ids) => `workflows/definitions/${ids.workflow}`,
  (ids) => `workflows/definitions/${ids.workflow}/versions/1`,
];

/** Listes rattachées à un objet : non vides pour l'organisation qui le détient. */
export const LINKED_ROUTES: ObjectRoute[] = [
  (ids) => `documents/${ids.document}/versions`,
  (ids) => `courriers/${ids.mail}/documents`,
];

/** Fichiers servis par l'API. */
export const FILE_ROUTES: ObjectRoute[] = [
  (ids) => `documents/${ids.document}/files/${ids.file}/content`,
  (ids) => `documents/${ids.document}/versions/${ids.version}/files/${ids.file}/content`,
  (ids) => `courriers/documents-scannes/${ids.scan}/content`,
  (ids) => `collab/documents/${ids.text}/export.docx`,
];

export interface WriteAttempt {
  name: string;
  /** `own` : objets de l'organisation qui appelle ; `target` : objets visés. */
  send: (api: ApiClient, own: ObjectIds, target: ObjectIds) => Promise<APIResponse>;
  status: number;
}

/** Écritures qui visent un objet par son identifiant, avec le refus attendu s'il est introuvable. */
export const WRITE_ATTEMPTS: WriteAttempt[] = [
  {
    name: 'réindexer un document',
    send: (api, _own, target) => api.raw.patch(`documents/${target.document}/indexation`, { label: 'Modifié' }),
    status: 404,
  },
  {
    name: 'supprimer un document',
    send: (api, _own, target) => api.raw.del(`documents/${target.document}`),
    status: 404,
  },
  {
    name: 'rattacher un document à son espace',
    send: (api, own, target) => api.raw.post(`spaces/${own.space}/documents`, { documentId: target.document }),
    status: 404,
  },
  {
    name: 'rattacher un document à son courrier',
    send: (api, own, target) => api.raw.post(`courriers/${own.mail}/documents`, { documentId: target.document }),
    status: 404,
  },
  {
    name: 'joindre un document à un nouveau départ',
    send: (api, _own, target) =>
      api.raw.post('courriers/depart', { title: 'Départ', date: today(), documentId: target.document }),
    status: 400,
  },
  {
    name: 'rattacher son document à un courrier',
    send: (api, own, target) => api.raw.post(`courriers/${target.mail}/documents`, { documentId: own.document }),
    status: 404,
  },
  {
    name: 'archiver un courrier',
    send: (api, _own, target) => api.raw.post(`courriers/${target.mail}/archiver`, {}),
    status: 404,
  },
  {
    name: 'supprimer un courrier',
    send: (api, _own, target) => api.raw.del(`courriers/${target.mail}`),
    status: 404,
  },
  {
    name: 'renommer un espace',
    send: (api, _own, target) => api.raw.patch(`spaces/${target.space}`, { label: 'Modifié' }),
    status: 404,
  },
  {
    name: 'rattacher son document à un espace',
    send: (api, own, target) => api.raw.post(`spaces/${target.space}/documents`, { documentId: own.document }),
    status: 404,
  },
  {
    name: 'créer un texte dans un espace',
    send: (api, _own, target) => api.raw.post('collab/documents', { spaceId: target.space, label: 'Texte' }),
    status: 404,
  },
  {
    name: 'supprimer un espace',
    send: (api, _own, target) => api.raw.del(`spaces/${target.space}`),
    status: 404,
  },
  {
    name: 'modifier un workflow',
    send: (api, _own, target) => api.raw.put(`workflows/definitions/${target.workflow}/draft`, { name: 'Modifié' }),
    status: 404,
  },
  {
    name: 'archiver un workflow',
    send: (api, _own, target) => api.raw.post(`workflows/definitions/${target.workflow}/archive`, {}),
    status: 404,
  },
  {
    // Le moteur répond « pas de version publiée », que le workflow soit absent ou non publié.
    name: 'lancer un workflow',
    send: (api, _own, target) => api.raw.post('workflows/instances', { definitionId: target.workflow }),
    status: 409,
  },
];
