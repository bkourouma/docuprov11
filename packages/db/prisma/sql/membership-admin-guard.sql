-- ============================================================================
-- Socle multi-tenant, lot A (collaborateurs) : chaque tenant garde au moins un administrateur actif
-- (FR-038, SC-011). Remplace l'ancienne protection par identifiant (« admin ») codée en dur.
--
-- Ce fichier est COPIÉ à l'identique dans la migration 20261218130000_membership_admin_guard : il
-- sert de référence et se ré-exécute sans effet de bord (CREATE OR REPLACE, PostgreSQL >= 14) :
--   prisma db execute --file prisma/sql/membership-admin-guard.sql --schema prisma
--
-- Administrateur actif : appartenance `app_user` avec `is_admin` vrai et `is_disabled` faux.
-- Défense en profondeur : le service des collaborateurs prend le MÊME verrou consultatif
-- transactionnel (clé `hashtext('app_user_admin')`, tenant) avant de relire l'état et d'écrire ;
-- ce déclencheur couvre en plus toute autre écriture (autre module, script, console SQL).
-- UPDATE seulement : la suppression d'une appartenance est contrôlée par le service (les
-- nettoyages d'outils et de tests suppriment des tenants entiers).
-- ============================================================================

CREATE OR REPLACE FUNCTION app_user_keep_one_admin() RETURNS trigger AS $$
BEGIN
  IF OLD."is_admin" AND NOT OLD."is_disabled"
     AND NOT (NEW."is_admin" AND NOT NEW."is_disabled") THEN
    -- Sérialise les retraits d'un même tenant : le second attend la fin du premier, puis relit
    -- l'état validé (nouvel instantané à chaque instruction en READ COMMITTED).
    PERFORM pg_advisory_xact_lock(hashtext('app_user_admin'), OLD."tenant_id");
    IF NOT EXISTS (
         SELECT 1 FROM "app_user"
          WHERE "tenant_id" = OLD."tenant_id"
            AND "user_id" <> OLD."user_id"
            AND "is_admin" AND NOT "is_disabled") THEN
      RAISE EXCEPTION 'app_user_last_admin : le tenant % doit garder au moins un administrateur actif', OLD."tenant_id"
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER "app_user_keep_one_admin" BEFORE UPDATE OF "is_admin", "is_disabled" ON "app_user"
  FOR EACH ROW EXECUTE FUNCTION app_user_keep_one_admin();
