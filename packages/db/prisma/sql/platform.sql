-- ============================================================================
-- Socle multi-tenant — objets SQL bruts non exprimables en Prisma : CHECK, uniques partiels ou sur
-- expression, colonne générée, déclencheurs (identifiant court immuable, journal de l'exploitant en
-- ajout seul, compatibilité appartenance -> compte, appartenance unique d'un compte sans adresse
-- prouvée). Modèles : packages/db/prisma/models/platform.prisma et `AppUser` (security.prisma).
--
-- Ce fichier est COPIÉ à l'identique dans la migration 20261218120000_multi_tenant (section
-- « SQL brut de la plateforme ») : il sert de référence et se ré-exécute sans effet de bord sur une
-- base créée par `prisma db push` :
--   prisma db execute --file prisma/sql/platform.sql --schema prisma
-- Convention de nommage du repo : uniques partiels ux_*, CHECK ck_*, index ix_*.
-- Aucune instruction destructive hors `account.full_name` (colonne d'une table neuve, recalculée) ;
-- fonctions et déclencheurs sont CREATE OR REPLACE (PostgreSQL >= 14).
-- ============================================================================

-- 1) tenant ------------------------------------------------------------------
DO $$ BEGIN
  ALTER TABLE "tenant" ADD CONSTRAINT "ck_tenant_status" CHECK ("status" IN ('active', 'suspended'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  -- Identifiant court : minuscules, chiffres et tirets, sans tiret en tête ni en fin (sert dans les adresses).
  ALTER TABLE "tenant" ADD CONSTRAINT "ck_tenant_slug" CHECK ("slug" ~ '^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "tenant" ADD CONSTRAINT "ck_tenant_name" CHECK (btrim("name") <> '');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "tenant" ADD CONSTRAINT "ck_tenant_locale" CHECK ("locale" IN ('fr', 'en', 'es', 'ar'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "tenant" ADD CONSTRAINT "ck_tenant_country" CHECK ("country" IS NULL OR "country" ~ '^[A-Z]{2}$');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "tenant" ADD CONSTRAINT "ck_tenant_session_epoch" CHECK ("session_epoch" >= 0);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
-- Nom unique sans égard à la casse ni aux espaces de bord (l'unique Prisma ne porte que sur la valeur exacte).
CREATE UNIQUE INDEX IF NOT EXISTS "ux_tenant_name_ci" ON "tenant" (lower(btrim("name")));

-- L'identifiant court ne change plus après la création (FR-001) : il est dans les adresses déjà émises.
CREATE OR REPLACE FUNCTION tenant_slug_immutable() RETURNS trigger AS $$
BEGIN
  IF NEW."slug" IS DISTINCT FROM OLD."slug" THEN
    RAISE EXCEPTION 'tenant % : l''identifiant court est immuable', OLD."tenant_id"
      USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER "tenant_slug_immutable" BEFORE UPDATE OF "slug" ON "tenant"
  FOR EACH ROW EXECUTE FUNCTION tenant_slug_immutable();

-- 2) tenant_suspension ---------------------------------------------------------
DO $$ BEGIN
  ALTER TABLE "tenant_suspension" ADD CONSTRAINT "ck_tenant_suspension_action" CHECK ("action" IN ('suspend', 'reactivate'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  -- Le motif est obligatoire (FR-005).
  ALTER TABLE "tenant_suspension" ADD CONSTRAINT "ck_tenant_suspension_reason" CHECK (btrim("reason") <> '');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 3) account -------------------------------------------------------------------
DO $$ BEGIN
  -- Une adresse n'est enregistrée comme prouvée qu'avec la date de sa preuve, et réciproquement.
  ALTER TABLE "account" ADD CONSTRAINT "ck_account_email_verified"
    CHECK (("email" IS NULL) = ("email_verified_at" IS NULL));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  -- Une adresse prouvée EST l'identifiant de connexion, en minuscules.
  ALTER TABLE "account" ADD CONSTRAINT "ck_account_email_login"
    CHECK ("email" IS NULL OR ("login" = "email" AND "email" = lower("email")));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "account" ADD CONSTRAINT "ck_account_login" CHECK (btrim("login") <> '');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "account" ADD CONSTRAINT "ck_account_locale" CHECK ("locale" IN ('fr', 'en', 'es', 'ar'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "account" ADD CONSTRAINT "ck_account_session_epoch" CHECK ("session_epoch" >= 0);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- `full_name` : colonne GÉNÉRÉE (prénom + nom). Une base créée par `prisma db push` la reçoit en
-- colonne ordinaire : elle est alors remplacée (table neuve, valeur recalculée, rien n'est perdu).
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_attribute
              WHERE attrelid = '"account"'::regclass AND attname = 'full_name'
                AND NOT attisdropped AND attgenerated = '') THEN
    ALTER TABLE "account" DROP COLUMN "full_name";
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_attribute
                  WHERE attrelid = '"account"'::regclass AND attname = 'full_name' AND NOT attisdropped) THEN
    ALTER TABLE "account" ADD COLUMN "full_name" VARCHAR(101)
      GENERATED ALWAYS AS (("first_name"::text || ' '::text) || "last_name"::text) STORED;
  END IF;
END $$;

-- 4) account_token ---------------------------------------------------------------
DO $$ BEGIN
  ALTER TABLE "account_token" ADD CONSTRAINT "ck_account_token_purpose"
    CHECK ("purpose" IN ('email_proof', 'password_reset', 'email_change'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "account_token" ADD CONSTRAINT "ck_account_token_values"
    CHECK (btrim("token_hash") <> '' AND "expires_at" > "created_at"
       AND ("target_email" IS NULL OR "target_email" = lower("target_email")));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  -- Preuve d'adresse et changement d'adresse visent une adresse.
  ALTER TABLE "account_token" ADD CONSTRAINT "ck_account_token_target"
    CHECK ("purpose" = 'password_reset' OR "target_email" IS NOT NULL);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 5) tenant_invitation -----------------------------------------------------------
DO $$ BEGIN
  ALTER TABLE "tenant_invitation" ADD CONSTRAINT "ck_tenant_invitation_kind" CHECK ("kind" IN ('member', 'support_admin'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "tenant_invitation" ADD CONSTRAINT "ck_tenant_invitation_status"
    CHECK ("status" IN ('pending', 'accepted', 'expired', 'revoked'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  -- Administrateur de dépannage : l'accord écrit de l'adresse de contact du tenant est référencé (FR-066),
  -- et il est forcément administrateur.
  ALTER TABLE "tenant_invitation" ADD CONSTRAINT "ck_tenant_invitation_support_consent"
    CHECK ("kind" <> 'support_admin' OR ("is_admin" AND "support_consent_ref" IS NOT NULL AND btrim("support_consent_ref") <> ''));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  -- Acceptée <=> date d'acceptation ; un compte accepteur suppose l'acceptation.
  ALTER TABLE "tenant_invitation" ADD CONSTRAINT "ck_tenant_invitation_accepted"
    CHECK ((("status" = 'accepted') = ("accepted_at" IS NOT NULL))
       AND ("accepted_account_id" IS NULL OR "status" = 'accepted'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "tenant_invitation" ADD CONSTRAINT "ck_tenant_invitation_values"
    CHECK (btrim("email") <> '' AND btrim("token_hash") <> '' AND "expires_at" > "created_at");
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
-- Une seule invitation en attente par (tenant, adresse), sans égard à la casse.
CREATE UNIQUE INDEX IF NOT EXISTS "ux_tenant_invitation_pending"
  ON "tenant_invitation" ("tenant_id", lower("email")) WHERE "status" = 'pending';

-- 6) platform_audit (journal de l'exploitant, APPEND-ONLY) -------------------------
DO $$ BEGIN
  ALTER TABLE "platform_audit" ADD CONSTRAINT "ck_platform_audit_action" CHECK (btrim("action") <> '');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "platform_audit" ADD CONSTRAINT "ck_platform_audit_details"
    CHECK ("details" IS NULL OR jsonb_typeof("details") = 'object');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Aucune modification, aucune suppression, aucune troncature depuis l'application (FR-044).
CREATE OR REPLACE FUNCTION platform_audit_append_only() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'platform_audit est en ajout seul : % refusé', TG_OP
    USING ERRCODE = 'restrict_violation';
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER "platform_audit_no_update" BEFORE UPDATE ON "platform_audit"
  FOR EACH ROW EXECUTE FUNCTION platform_audit_append_only();
CREATE OR REPLACE TRIGGER "platform_audit_no_delete" BEFORE DELETE ON "platform_audit"
  FOR EACH ROW EXECUTE FUNCTION platform_audit_append_only();
CREATE OR REPLACE TRIGGER "platform_audit_no_truncate" BEFORE TRUNCATE ON "platform_audit"
  FOR EACH STATEMENT EXECUTE FUNCTION platform_audit_append_only();

-- 7) scan_agent_key / connector_root (modèles tenant) -------------------------------
DO $$ BEGIN
  ALTER TABLE "scan_agent_key" ADD CONSTRAINT "ck_scan_agent_key_values"
    CHECK (btrim("name") <> '' AND "key_hash" ~ '^[0-9a-f]{64}$' AND btrim("key_prefix") <> '');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE INDEX IF NOT EXISTS "ix_scan_agent_key_active"
  ON "scan_agent_key" ("tenant_id") WHERE "revoked_at" IS NULL;
DO $$ BEGIN
  ALTER TABLE "connector_root" ADD CONSTRAINT "ck_connector_root_kind" CHECK ("kind" IN ('folder', 'host'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "connector_root" ADD CONSTRAINT "ck_connector_root_value"
    CHECK (btrim("value") <> '' AND ("kind" <> 'host' OR "value" = lower("value")));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 8) app_user : appartenance d'un compte -----------------------------------------
DO $$ BEGIN
  ALTER TABLE "app_user" ADD CONSTRAINT "ck_app_user_session_epoch" CHECK ("session_epoch" >= 0);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- COMPATIBILITÉ (à retirer par le lot utilisateurs) : une appartenance insérée sans compte reçoit un
-- compte neuf, construit à partir des colonnes de compatibilité : identifiant libre = `username`,
-- aucune adresse prouvée, adresse de contact = `email`. L'identifiant de connexion est unique sur la
-- plateforme : un `username` déjà pris par un autre compte fait échouer l'insertion.
CREATE OR REPLACE FUNCTION app_user_compat_account() RETURNS trigger AS $$
DECLARE
  v_account_id integer;
BEGIN
  IF NEW."account_id" IS NULL THEN
    INSERT INTO "account" ("login", "email", "email_verified_at", "contact_email", "password_hash",
                           "first_name", "last_name", "locale", "must_change_pwd")
    VALUES (NEW."username", NULL, NULL, NEW."email", NEW."password_hash",
            NEW."first_name", NEW."last_name", NEW."locale", NEW."must_change_pwd")
    RETURNING "account_id" INTO v_account_id;
    NEW."account_id" := v_account_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Les déclencheurs BEFORE d'une table s'exécutent dans l'ordre alphabétique de leur nom :
-- `app_user_compat_account` (création du compte) passe avant `app_user_single_membership`.
CREATE OR REPLACE TRIGGER "app_user_compat_account" BEFORE INSERT ON "app_user"
  FOR EACH ROW EXECUTE FUNCTION app_user_compat_account();

-- Un compte sans adresse prouvée n'appartient qu'à UN tenant (FR-024). La ligne du compte est
-- verrouillée : deux rattachements simultanés du même compte sont sérialisés.
CREATE OR REPLACE FUNCTION app_user_single_membership() RETURNS trigger AS $$
DECLARE
  v_email text;
BEGIN
  SELECT "email" INTO v_email FROM "account" WHERE "account_id" = NEW."account_id" FOR UPDATE;
  IF FOUND AND v_email IS NULL AND EXISTS (
       SELECT 1 FROM "app_user" WHERE "account_id" = NEW."account_id" AND "user_id" <> NEW."user_id") THEN
    RAISE EXCEPTION 'compte sans adresse prouvée : une seule appartenance permise'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER "app_user_single_membership" BEFORE INSERT OR UPDATE OF "account_id" ON "app_user"
  FOR EACH ROW EXECUTE FUNCTION app_user_single_membership();

-- Pendant de la règle côté compte : un compte qui a plusieurs appartenances ne perd pas son adresse prouvée.
CREATE OR REPLACE FUNCTION account_keep_proof_if_shared() RETURNS trigger AS $$
BEGIN
  IF NEW."email" IS NULL AND OLD."email" IS NOT NULL
     AND (SELECT count(*) FROM "app_user" WHERE "account_id" = NEW."account_id") > 1 THEN
    RAISE EXCEPTION 'compte % rattaché à plusieurs tenants : l''adresse prouvée ne peut pas être retirée', NEW."account_id"
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER "account_keep_proof_if_shared" BEFORE UPDATE OF "email" ON "account"
  FOR EACH ROW EXECUTE FUNCTION account_keep_proof_if_shared();

-- COMPATIBILITÉ (à retirer par le lot utilisateurs) : ce que les modules existants écrivent encore
-- sur `app_user` est recopié vers le compte, colonne par colonne et seulement si elle a changé (une
-- valeur posée directement sur le compte n'est pas écrasée par une copie périmée). Jamais l'inverse :
-- le service d'authentification écrit lui-même les deux côtés.
-- La recopie n'a lieu que pour un compte à UNE SEULE appartenance : l'écriture d'une appartenance ne
-- modifie jamais le mot de passe, le nom ni la langue d'un compte partagé entre tenants (FR-053).
-- Dans ce cas le compte est laissé tel quel, sans erreur.
CREATE OR REPLACE FUNCTION app_user_compat_sync_account() RETURNS trigger AS $$
BEGIN
  IF (SELECT count(*) FROM "app_user" m WHERE m."account_id" = NEW."account_id") > 1 THEN
    RETURN NULL;
  END IF;
  UPDATE "account" a SET
    "password_hash"   = CASE WHEN NEW."password_hash" IS DISTINCT FROM OLD."password_hash" THEN NEW."password_hash" ELSE a."password_hash" END,
    "must_change_pwd" = CASE WHEN NEW."must_change_pwd" IS DISTINCT FROM OLD."must_change_pwd" THEN NEW."must_change_pwd" ELSE a."must_change_pwd" END,
    "first_name"      = CASE WHEN NEW."first_name" IS DISTINCT FROM OLD."first_name" THEN NEW."first_name" ELSE a."first_name" END,
    "last_name"       = CASE WHEN NEW."last_name" IS DISTINCT FROM OLD."last_name" THEN NEW."last_name" ELSE a."last_name" END,
    "locale"          = CASE WHEN NEW."locale" IS DISTINCT FROM OLD."locale" THEN NEW."locale" ELSE a."locale" END,
    "contact_email"   = CASE WHEN NEW."email" IS DISTINCT FROM OLD."email" THEN NEW."email" ELSE a."contact_email" END,
    "updated_at"      = now()
  WHERE a."account_id" = NEW."account_id";
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER "app_user_compat_sync_account"
  AFTER UPDATE OF "password_hash", "must_change_pwd", "first_name", "last_name", "locale", "email" ON "app_user"
  FOR EACH ROW
  WHEN (NEW."password_hash" IS DISTINCT FROM OLD."password_hash"
     OR NEW."must_change_pwd" IS DISTINCT FROM OLD."must_change_pwd"
     OR NEW."first_name" IS DISTINCT FROM OLD."first_name"
     OR NEW."last_name" IS DISTINCT FROM OLD."last_name"
     OR NEW."locale" IS DISTINCT FROM OLD."locale"
     OR NEW."email" IS DISTINCT FROM OLD."email")
  EXECUTE FUNCTION app_user_compat_sync_account();
