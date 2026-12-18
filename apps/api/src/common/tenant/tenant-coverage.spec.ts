// Test de couverture du cloisonnement (FR-022, SC-002) : chaque modèle du schéma Prisma doit être
// « tenant » (champ scalaire `tenantId` Int obligatoire), « plateforme » ou « commun ».
//
// Contrôle d'index (`tenantId` en tête d'un index) : NON FAIT ICI. Le DMMF du client ne décrit que
// la clé primaire et les index uniques, pas les `@@index` simples ; ce point relève de la revue du
// schéma et de la migration.
import {
  COMMON_MODELS,
  OPERATOR_ACCESSIBLE_TENANT_MODELS,
  PLATFORM_MODELS,
  Prisma,
  TENANT_ID_FIELD,
  type DmmfDatamodelLike,
  type DmmfFieldLike,
} from '@archivage/db';

/**
 * Modèles plateforme qui portent aussi un `tenantId` (relation vers un tenant précis) sans devenir
 * des modèles tenant : ils restent réservés au contexte plateforme et ne sont jamais filtrés.
 * Toute entrée ajoutée ici doit être justifiée.
 */
const PLATFORM_MODELS_WITH_TENANT_ID: readonly string[] = [
  // Le tenant lui-même : sa clé primaire s'appelle tenantId.
  'Tenant',
  // Historique de suspension d'un tenant précis, géré côté plateforme.
  'TenantSuspension',
  // Invitation émise pour un tenant donné, mais gérée côté plateforme.
  'TenantInvitation',
  // Journal de l'exploitant : tenantId facultatif (action visant un tenant), jamais filtré.
  'PlatformAudit',
];

interface Listes {
  platform: readonly string[];
  common: readonly string[];
  operatorAccessible: readonly string[];
  platformWithTenantId: readonly string[];
}

const LISTES_REELLES: Listes = {
  platform: PLATFORM_MODELS,
  common: COMMON_MODELS,
  operatorAccessible: OPERATOR_ACCESSIBLE_TENANT_MODELS,
  platformWithTenantId: PLATFORM_MODELS_WITH_TENANT_ID,
};

function tenantIdField(fields: readonly DmmfFieldLike[]): DmmfFieldLike | undefined {
  return fields.find((f) => f.name === TENANT_ID_FIELD && f.kind === 'scalar');
}

/** Contrôle de classification : renvoie la liste des anomalies (vide = conforme). */
export function checkClassification(
  datamodel: DmmfDatamodelLike,
  listes: Listes = LISTES_REELLES,
): string[] {
  const problems: string[] = [];
  const names = new Set(datamodel.models.map((m) => m.name));

  // (c) tout nom des listes doit exister dans le schéma.
  for (const [label, list] of [
    ['PLATFORM_MODELS', listes.platform],
    ['COMMON_MODELS', listes.common],
    ['OPERATOR_ACCESSIBLE_TENANT_MODELS', listes.operatorAccessible],
    ['PLATFORM_MODELS_WITH_TENANT_ID', listes.platformWithTenantId],
  ] as const) {
    for (const name of list) {
      if (!names.has(name))
        problems.push(`${label} : le modèle « ${name} » n'existe pas dans le schéma`);
    }
  }

  // (b) un modèle ne peut pas être à la fois plateforme et commun.
  for (const name of listes.platform) {
    if (listes.common.includes(name))
      problems.push(`« ${name} » est classé à la fois plateforme et commun`);
  }

  for (const model of datamodel.models) {
    const name = model.name;
    const field = tenantIdField(model.fields);
    const isPlatform = listes.platform.includes(name);
    const isCommon = listes.common.includes(name);

    if (isCommon && field) {
      // (d) un catalogue commun ne porte pas de tenantId.
      problems.push(`« ${name} » est commun mais porte un champ tenantId`);
    }
    if (isPlatform && field && !listes.platformWithTenantId.includes(name)) {
      // (d) idem pour la plateforme, sauf exception nommée.
      problems.push(`« ${name} » est plateforme mais porte un champ tenantId non autorisé`);
    }
    if (isPlatform || isCommon) continue;

    // Modèle tenant attendu.
    if (!field) {
      // (a) ni tenant, ni plateforme, ni commun.
      problems.push(`« ${name} » n'est classé ni tenant (tenantId), ni plateforme, ni commun`);
      continue;
    }
    if (field.type !== 'Int' || field.isRequired !== true || field.isList === true) {
      problems.push(`« ${name} » : tenantId doit être un Int obligatoire (type ${field.type})`);
    }
  }

  // Les modèles accessibles à l'exploitant sont des modèles tenant.
  for (const name of listes.operatorAccessible) {
    const model = datamodel.models.find((m) => m.name === name);
    if (!model) continue;
    if (
      !tenantIdField(model.fields) ||
      listes.platform.includes(name) ||
      listes.common.includes(name)
    ) {
      problems.push(`« ${name} » (accessible à l'exploitant) doit être un modèle tenant`);
    }
  }

  return problems;
}

function repartition(datamodel: DmmfDatamodelLike, listes: Listes = LISTES_REELLES) {
  const counts = { tenant: 0, plateforme: 0, commun: 0, autre: 0 };
  for (const model of datamodel.models) {
    if (listes.platform.includes(model.name)) counts.plateforme += 1;
    else if (listes.common.includes(model.name)) counts.commun += 1;
    else if (tenantIdField(model.fields)) counts.tenant += 1;
    else counts.autre += 1;
  }
  return counts;
}

const REEL = Prisma.dmmf.datamodel as unknown as DmmfDatamodelLike;

const tenantId = (over: Partial<DmmfFieldLike> = {}): DmmfFieldLike => ({
  name: 'tenantId',
  kind: 'scalar',
  type: 'Int',
  isRequired: true,
  isList: false,
  ...over,
});
const idField: DmmfFieldLike = { name: 'id', kind: 'scalar', type: 'Int', isRequired: true };

/** DMMF minimal conforme : un modèle de chaque classe. */
const LISTES_FIXTURE: Listes = {
  platform: ['Tenant', 'Invitation'],
  common: ['Catalogue'],
  operatorAccessible: ['Cle'],
  platformWithTenantId: ['Invitation'],
};
const FIXTURE_CONFORME: DmmfDatamodelLike = {
  models: [
    { name: 'Tenant', fields: [idField] },
    { name: 'Invitation', fields: [idField, tenantId()] },
    { name: 'Catalogue', fields: [idField] },
    { name: 'Cle', fields: [idField, tenantId()] },
    { name: 'Document', fields: [idField, tenantId()] },
  ],
};

describe('couverture du cloisonnement — schéma réel (FR-022, SC-002)', () => {
  it('chaque modèle est classé tenant, plateforme ou commun, sans anomalie', () => {
    const counts = repartition(REEL);
    console.table({
      'Modèles tenant': counts.tenant,
      'Modèles plateforme': counts.plateforme,
      'Modèles communs': counts.commun,
      'Non classés': counts.autre,
      Total: REEL.models.length,
    });
    expect(checkClassification(REEL)).toEqual([]);
    expect(counts.autre).toBe(0);
    expect(counts.tenant + counts.plateforme + counts.commun).toBe(REEL.models.length);
  });
});

describe('garde-fous du test de couverture (il détecte bien les anomalies)', () => {
  it('la fixture conforme ne produit aucune anomalie', () => {
    expect(checkClassification(FIXTURE_CONFORME, LISTES_FIXTURE)).toEqual([]);
  });

  it('(a) signale un modèle sans tenantId et sans classe', () => {
    const dm: DmmfDatamodelLike = {
      models: [...FIXTURE_CONFORME.models, { name: 'Orphelin', fields: [idField] }],
    };
    expect(checkClassification(dm, LISTES_FIXTURE)).toEqual([
      expect.stringContaining("« Orphelin » n'est classé"),
    ]);
  });

  it("mutation : retirer tenantId d'un modèle tenant fait échouer le contrôle", () => {
    const dm: DmmfDatamodelLike = {
      models: FIXTURE_CONFORME.models.map((m) =>
        m.name === 'Document' ? { ...m, fields: m.fields.filter((f) => f.name !== 'tenantId') } : m,
      ),
    };
    expect(checkClassification(dm, LISTES_FIXTURE)).toEqual([
      expect.stringContaining('« Document »'),
    ]);
  });

  it('mutation sur le schéma réel : retirer tenantId du modèle Document est détecté', () => {
    const mute: DmmfDatamodelLike = {
      models: REEL.models.map((m) =>
        m.name === 'Document' ? { ...m, fields: m.fields.filter((f) => f.name !== 'tenantId') } : m,
      ),
    };
    expect(checkClassification(mute).some((p) => p.includes('« Document »'))).toBe(true);
  });

  it('(a) signale un tenantId de mauvais type ou facultatif', () => {
    const dm: DmmfDatamodelLike = {
      models: [
        ...FIXTURE_CONFORME.models,
        { name: 'Facultatif', fields: [idField, tenantId({ isRequired: false })] },
        { name: 'Texte', fields: [idField, tenantId({ type: 'String' })] },
      ],
    };
    const problems = checkClassification(dm, LISTES_FIXTURE);
    expect(problems).toHaveLength(2);
  });

  it('(b) signale un modèle classé plateforme et commun', () => {
    const listes = { ...LISTES_FIXTURE, common: ['Catalogue', 'Tenant'] };
    expect(checkClassification(FIXTURE_CONFORME, listes).join('\n')).toContain(
      'à la fois plateforme et commun',
    );
  });

  it('(c) signale un nom de liste absent du schéma', () => {
    const listes = { ...LISTES_FIXTURE, operatorAccessible: ['Cle', 'Fantome'] };
    expect(checkClassification(FIXTURE_CONFORME, listes).join('\n')).toContain('« Fantome »');
  });

  it('(d) signale un modèle commun ou plateforme portant un tenantId non autorisé', () => {
    const dm: DmmfDatamodelLike = {
      models: FIXTURE_CONFORME.models.map((m) =>
        m.name === 'Catalogue' || m.name === 'Tenant' ? { ...m, fields: [idField, tenantId()] } : m,
      ),
    };
    const problems = checkClassification(dm, LISTES_FIXTURE);
    expect(problems).toHaveLength(2);
    expect(problems.join('\n')).toContain('« Catalogue » est commun');
    expect(problems.join('\n')).toContain('« Tenant » est plateforme');
  });
});
