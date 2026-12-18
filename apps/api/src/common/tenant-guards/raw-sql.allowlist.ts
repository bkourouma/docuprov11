// Liste blanche du garde « SQL brut sur table tenant » (voir raw-sql.guard.spec.ts).
//
// Une entrée dispense UNE requête (ou un fichier entier pour une entrée sans `contains`) de la
// règle « sqlTenantFilter / withTenantId obligatoire sur toute table tenant ». Chaque entrée
// doit dire POURQUOI la requête est sûre. Le test échoue si une entrée ne correspond plus à
// aucune requête en infraction (liste blanche périmée) : on la retire alors.
//
// Catégories :
//  - platform  : lecture/écriture volontaire en contexte plateforme (hors tenant) ;
//  - catalogue : DDL, catalogue système, verrous : aucune donnée de tenant lue ;
//  - reprise   : outil de reprise de données (migration d'une installation existante) ;
//  - seed      : jeu de départ exécuté hors requête, avant tout tenant ;
//  - explicit  : `tenant_id` géré explicitement et vérifié dans la requête elle-même.

export type SqlAllowCategory = 'platform' | 'catalogue' | 'reprise' | 'seed' | 'explicit';

export interface SqlAllowEntry {
  /** Chemin relatif POSIX du fichier. */
  file: string;
  /** Fragment (minuscules) du SQL normalisé qui identifie la requête ; absent = toutes les requêtes du fichier. */
  contains?: string;
  category: SqlAllowCategory;
  /** Pourquoi la requête respecte quand même le cloisonnement. */
  reason: string;
  /**
   * Entrée provisionnée pour un fichier encore en cours d'écriture par un autre exécutant : elle
   * n'est jamais jugée périmée (fichier absent ou sans infraction).
   */
  provisional?: boolean;
}

export const RAW_SQL_ALLOWLIST: readonly SqlAllowEntry[] = [
  {
    file: 'apps/api/src/modules/connectors/whatsapp-webhook.service.ts',
    contains: 'from ged_source_connector c',
    category: 'platform',
    reason:
      "Route publique sans contexte : lit uniquement tenant_id d'une ligne désignée par son identifiant, " +
      "en contexte plateforme, pour ouvrir ensuite le contexte du tenant (resolveConnectorTenant).",
  },
  {
    file: 'packages/db/src/tenant/console-reads.ts',
    category: 'platform',
    reason:
      "Console de l'exploitant : agrégats par tenant et liste des administrateurs, SQL constant et " +
      'paramétré, exécuté en contexte plateforme exigé ; aucune ligne de contenu (test dédié console-reads).',
  },
  {
    file: 'apps/api/src/cli/reprise/catalog-sql.ts',
    category: 'reprise',
    reason:
      "Outil de reprise : tout son SQL brut est dans ce fichier (catalogue, décomptes, empreintes, " +
      "réécriture des chemins des scans) ; opérations de plateforme exécutées une fois, hors requête, " +
      'avant ou pendant le rattachement des données existantes au premier tenant.',
  },
];
