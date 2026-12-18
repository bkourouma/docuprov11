-- ============================================================================
-- Socle multi-tenant, contraintes restantes (2026-12-18) — specs/003-socle-multi-tenant/spec.md
-- (FR-014, FR-050). Suite de 20261218120000_multi_tenant ; même style : AUCUNE commande de
-- transaction (`prisma migrate deploy` l'exécute en un seul envoi, `psql -1` l'enveloppe), donc tout
-- ou rien, et ré-exécutable sans effet (IF NOT EXISTS / remplacements conditionnels).
--
-- Ce que fait cette migration :
--  1. FR-014 : unicité (tenant, nom sans égard à la casse) des rôles ACTIFS (`role.name`) et des
--     espaces GED ACTIFS (`ged_space.label`). Règle « lignes actives seulement » : un rôle désactivé
--     ou un espace archivé libère son nom (comme les libellés des référentiels, section 5 de la
--     migration multi_tenant) ; aucune vérification de doublon n'existait auparavant dans les services.
--     Doublons existants : la migration NE FAIT PAS ÉCHOUER ; elle renomme de façon déterministe :
--       - l'identifiant le plus ancien garde son nom tel quel ;
--       - les suivants (ordre croissant des identifiants) reçoivent le suffixe « (2) », « (3) »…,
--         le nom d'origine étant tronqué pour tenir dans la colonne (200 caractères) ;
--       - un nouveau nom n'est retenu que s'il est libre dans le tenant (parmi les lignes actives,
--         sans égard à la casse), sinon le numéro suivant est essayé ;
--       - chaque renommage est consigné par RAISE NOTICE (ancien -> nouveau).
--     Deux tenants différents peuvent porter le même nom.
--  2. `ged_space.publication_slug` : unique PAR tenant (remplace l'index unique global).
--  3. `acquisition_batch.batch_guid` : unique PAR tenant (remplace l'index unique global ; le guid ne
--     figure dans aucune adresse publique).
--  4. `wf_timer` : index (tenant_id, status, fire_at) pour la relecture des échéances par tenant.
--  5. Marqueur d'audit des événements retenus pendant une suspension (`wf_event:...` /
--     `held_during_suspension` dans `data_change_audit`) : clé unique partielle (tenant_id,
--     object_ref). Les lignes d'audit ne sont JAMAIS modifiées : si des doublons existent déjà, la
--     clé n'est pas posée, la migration le consigne par RAISE NOTICE et se poursuit (la ré-exécution
--     la posera une fois les doublons traités).
--
-- Les index sur expression ou partiels ne sont pas exprimables en Prisma : ils restent ici (comme
-- ceux de la migration multi_tenant) ; les index simples sont aussi déclarés dans les fichiers .prisma.
-- ============================================================================

-- ============================================================================
-- 1) Unicité des noms de rôles et des libellés d'espaces (lignes actives)
-- ============================================================================

-- Renomme les doublons d'une table. p_id : colonne identifiant ; p_col : colonne du nom ; p_len : longueur.
CREATE OR REPLACE FUNCTION pg_temp.mt_dedupe_active_names(p_table text, p_id text, p_col text, p_len integer)
RETURNS void AS $$
DECLARE
  r record;
  v_n integer;
  v_suffix text;
  v_new text;
BEGIN
  FOR r IN EXECUTE format(
    'SELECT %1$I AS id, tenant_id, %2$I AS nm FROM %3$I WHERE is_active ORDER BY %1$I', p_id, p_col, p_table)
  LOOP
    CONTINUE WHEN NOT EXISTS (
      SELECT 1 FROM pg_temp.mt_probe(p_table, p_id, p_col, r.tenant_id, r.nm, r.id));
    v_n := 2;
    LOOP
      v_suffix := ' (' || v_n || ')';
      v_new := left(r.nm, p_len - length(v_suffix)) || v_suffix;
      EXIT WHEN NOT EXISTS (
        SELECT 1 FROM pg_temp.mt_probe(p_table, p_id, p_col, r.tenant_id, v_new, NULL));
      v_n := v_n + 1;
    END LOOP;
    EXECUTE format('UPDATE %1$I SET %2$I = $1 WHERE %3$I = $2', p_table, p_col, p_id) USING v_new, r.id;
    RAISE NOTICE 'tenant_constraints: %.% n° % (tenant %) : "%" -> "%"', p_table, p_col, r.id, r.tenant_id, r.nm, v_new;
  END LOOP;
END;
$$ LANGUAGE plpgsql;

-- Lignes actives du tenant portant ce nom (sans égard à la casse) ; si p_before est fourni, seulement
-- celles d'identifiant plus ancien, sinon (p_before NULL) toutes (sert à tester qu'un nom est libre).
CREATE OR REPLACE FUNCTION pg_temp.mt_probe(p_table text, p_id text, p_col text, p_tenant integer, p_name text, p_before integer)
RETURNS TABLE (found integer) AS $$
BEGIN
  RETURN QUERY EXECUTE format(
    'SELECT 1 FROM %1$I WHERE is_active AND tenant_id = $1 AND lower(%2$I) = lower($2) AND ($3 IS NULL OR %3$I < $3)',
    p_table, p_col, p_id) USING p_tenant, p_name, p_before;
END;
$$ LANGUAGE plpgsql;

SELECT pg_temp.mt_dedupe_active_names('role', 'role_id', 'name', 200);
SELECT pg_temp.mt_dedupe_active_names('ged_space', 'ged_space_id', 'label', 200);

CREATE UNIQUE INDEX IF NOT EXISTS "ux_role_name_active"
  ON "role" ("tenant_id", lower("name")) WHERE "is_active";
CREATE UNIQUE INDEX IF NOT EXISTS "ux_ged_space_label_active"
  ON "ged_space" ("tenant_id", lower("label")) WHERE "is_active";

-- ============================================================================
-- 2) et 3) publication_slug et batch_guid : uniques par tenant
-- ============================================================================

DROP INDEX IF EXISTS "ged_space_publication_slug_key";
CREATE UNIQUE INDEX IF NOT EXISTS "ged_space_tenant_id_publication_slug_key"
  ON "ged_space" ("tenant_id", "publication_slug");

DROP INDEX IF EXISTS "acquisition_batch_batch_guid_key";
CREATE UNIQUE INDEX IF NOT EXISTS "acquisition_batch_tenant_id_batch_guid_key"
  ON "acquisition_batch" ("tenant_id", "batch_guid");

-- ============================================================================
-- 4) Minuteries : relecture par tenant
-- ============================================================================

CREATE INDEX IF NOT EXISTS "wf_timer_tenant_id_status_fire_at_idx"
  ON "wf_timer" ("tenant_id", "status", "fire_at");

-- ============================================================================
-- 5) Marqueur d'audit des événements retenus pendant une suspension
-- ============================================================================

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = current_schema()
             AND indexname = 'ux_data_change_audit_wf_event_held') THEN
    RETURN;
  END IF;
  IF EXISTS (
    SELECT 1 FROM "data_change_audit"
    WHERE "old_value" = 'held_during_suspension' AND "object_ref" LIKE 'wf_event:%'
    GROUP BY "tenant_id", "object_ref" HAVING count(*) > 1
  ) THEN
    RAISE NOTICE 'tenant_constraints: doublons de marqueurs wf_event : clé unique ux_data_change_audit_wf_event_held NON posée (lignes d''audit conservées telles quelles)';
    RETURN;
  END IF;
  CREATE UNIQUE INDEX "ux_data_change_audit_wf_event_held"
    ON "data_change_audit" ("tenant_id", "object_ref")
    WHERE "old_value" = 'held_during_suspension' AND "object_ref" LIKE 'wf_event:%';
END
$$;
