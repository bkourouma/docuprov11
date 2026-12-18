// Lecture du modèle de données Prisma (DMMF) pour le cloisonnement.
//
// Types STRUCTURELS minimaux : ils acceptent le DMMF du client généré (`Prisma.dmmf.datamodel`)
// comme un DMMF « fixture » écrit à la main dans les tests.
import { Prisma } from '@prisma/client';

/** Champ du DMMF (sous-ensemble utile au cloisonnement). */
export interface DmmfFieldLike {
  readonly name: string;
  readonly kind: string; // 'scalar' | 'object' | 'enum' | 'unsupported'
  readonly type: string;
  readonly isList?: boolean;
  readonly isRequired?: boolean;
  readonly hasDefaultValue?: boolean;
  readonly relationName?: string | null;
  readonly relationFromFields?: readonly string[];
  readonly relationToFields?: readonly string[];
}

/** Modèle du DMMF (sous-ensemble utile au cloisonnement). */
export interface DmmfModelLike {
  readonly name: string;
  readonly fields: readonly DmmfFieldLike[];
}

/** Modèle de données du DMMF (`Prisma.dmmf.datamodel`). */
export interface DmmfDatamodelLike {
  readonly models: readonly DmmfModelLike[];
}

/** Nom du champ scalaire qui porte l'appartenance à un tenant. */
export const TENANT_ID_FIELD = 'tenantId';

/** Modèle indexé pour un accès rapide pendant le parcours des arguments. */
export interface IndexedModel {
  readonly name: string;
  readonly fields: ReadonlyMap<string, DmmfFieldLike>;
  readonly hasTenantId: boolean;
  /** Relation « propriétaire » dont la clé étrangère est exactement `[tenantId]` (relation vers Tenant). */
  readonly tenantRelation: DmmfFieldLike | undefined;
  /** Champs relationnels dont ce modèle porte la clé étrangère (présents seulement en saisie « checked »). */
  readonly ownedRelations: ReadonlySet<string>;
  /** Scalaires qui servent de clé étrangère (présents seulement en saisie « unchecked »). */
  readonly foreignKeyScalars: ReadonlySet<string>;
}

export type DmmfIndex = ReadonlyMap<string, IndexedModel>;

const cache = new WeakMap<object, DmmfIndex>();

/** Index (mis en cache) des modèles d'un DMMF. */
export function indexDatamodel(datamodel: DmmfDatamodelLike): DmmfIndex {
  const cached = cache.get(datamodel);
  if (cached) return cached;
  const index = new Map<string, IndexedModel>();
  for (const model of datamodel.models) {
    const fields = new Map<string, DmmfFieldLike>();
    const ownedRelations = new Set<string>();
    const foreignKeyScalars = new Set<string>();
    let tenantRelation: DmmfFieldLike | undefined;
    for (const field of model.fields) {
      fields.set(field.name, field);
      const from = field.relationFromFields ?? [];
      if (field.kind === 'object' && from.length > 0) {
        ownedRelations.add(field.name);
        for (const fk of from) foreignKeyScalars.add(fk);
        if (from.length === 1 && from[0] === TENANT_ID_FIELD) tenantRelation = field;
      }
    }
    const tenantField = fields.get(TENANT_ID_FIELD);
    index.set(model.name, {
      name: model.name,
      fields,
      hasTenantId: tenantField !== undefined && tenantField.kind === 'scalar',
      tenantRelation,
      ownedRelations,
      foreignKeyScalars,
    });
  }
  cache.set(datamodel, index);
  return index;
}

/** DMMF du client Prisma généré. */
export function generatedDatamodel(): DmmfDatamodelLike {
  return Prisma.dmmf.datamodel as unknown as DmmfDatamodelLike;
}
