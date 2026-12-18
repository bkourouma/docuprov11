-- ============================================================================
-- Socle multi-tenant, lot 0 « Fondations » (2026-12-18) — specs/003-socle-multi-tenant/spec.md
-- Modèles : packages/db/prisma/models/platform.prisma (+ `tenantId` sur chaque modèle tenant).
--
-- Ce que fait cette migration, sans perte ni renumérotation (FR-045, FR-047, FR-049) :
--  1. crée les tables de la plateforme (tenant, historique des suspensions, comptes, jetons,
--     invitations, journal de l'exploitant) et deux tables tenant neuves (clés d'agent de
--     numérisation, racines de connecteurs) ;
--  2. crée le PREMIER TENANT à partir de l'installation (identifiant court `principal`, nom repris de
--     `email_template_setting.org_name` s'il est renseigné, sinon « Organisation principale ») ;
--  3. ajoute `tenant_id` (NOT NULL, clé étrangère, index) à toutes les tables métier et de réglage et
--     y range toutes les lignes existantes dans ce premier tenant ;
--  4. crée un compte par utilisateur existant, EN CONSERVANT son identifiant, son mot de passe, ses
--     noms, sa langue et son obligation de changer de mot de passe ; aucun compte repris n'a d'adresse
--     prouvée (l'ancienne adresse devient l'adresse de contact, FR-054) ;
--  5. rend propres à chaque tenant les unicités qui valaient pour toute l'installation (libellés,
--     codes, noms, numéros de courrier, identifiant de connexion, extension de type de fichier) ;
--  6. transforme les réglages à ligne unique (IA, présentation des e-mails, plafond global des
--     agents) en une ligne par tenant ;
--  7. pose les contraintes et déclencheurs de la plateforme (copie de prisma/sql/platform.sql) et
--     rend les garde-fous qui comparent des lignes entre elles attentifs au tenant.
--
-- Garanties :
--  - TOUT OU RIEN : le script ne contient aucune commande de transaction ; `prisma migrate deploy`
--    l'exécute en un seul envoi (transaction implicite), `psql -1` l'enveloppe dans une transaction.
--    Interrompu ou en échec, il ne laisse rien (FR-050).
--  - RÉ-EXÉCUTABLE sans doublon : IF NOT EXISTS, INSERT ... WHERE NOT EXISTS, contraintes nommées
--    ajoutées seulement si absentes, index remplacés seulement s'ils ne portent pas encore le tenant.
--  - AUCUN fichier sur disque n'est touché, AUCUN e-mail ni notification n'est émis (FR-051).
--  - AUCUNE valeur par défaut sur `tenant_id` (ni sur `app_user.account_id`) à la fin : une écriture
--    sans tenant échoue. Le schéma Prisma déclare `@default(dbgenerated())` (sans expression) : le
--    client accepte une création sans `tenantId`, que l'extension Prisma pose à l'exécution, et
--    `prisma migrate diff` ne voit aucune dérive (un `DEFAULT NULL` ne serait jamais conservé par
--    PostgreSQL et resterait proposé à chaque diff).
--
-- Hors de cette migration (lots suivants ou seed) : la vérification de la sauvegarde de moins de
-- 24 heures (FR-050) et le rapport de reprise détaillé (FR-046) relèvent de l'outil de reprise ; le
-- premier compte exploitant (FR-051) relève du seed.
-- ============================================================================

-- ============================================================================
-- 1) Tables de la plateforme
-- ============================================================================

CREATE TABLE IF NOT EXISTS "tenant" (
    "tenant_id" SERIAL NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "slug" VARCHAR(63) NOT NULL,
    "legal_name" VARCHAR(300),
    "logo_file_name" VARCHAR(260),
    "contact_email" VARCHAR(200),
    "contact_phone" VARCHAR(60),
    "address" VARCHAR(500),
    "country" VARCHAR(2),
    "locale" VARCHAR(5) NOT NULL DEFAULT 'fr',
    "time_zone" VARCHAR(64) NOT NULL DEFAULT 'UTC',
    "status" VARCHAR(16) NOT NULL DEFAULT 'active',
    "creation_key" VARCHAR(100),
    "session_epoch" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_activity_at" TIMESTAMPTZ(0),

    CONSTRAINT "tenant_pkey" PRIMARY KEY ("tenant_id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "tenant_name_key" ON "tenant"("name");
CREATE UNIQUE INDEX IF NOT EXISTS "tenant_slug_key" ON "tenant"("slug");
CREATE UNIQUE INDEX IF NOT EXISTS "tenant_creation_key_key" ON "tenant"("creation_key");
CREATE INDEX IF NOT EXISTS "tenant_status_idx" ON "tenant"("status");

CREATE TABLE IF NOT EXISTS "tenant_suspension" (
    "tenant_suspension_id" SERIAL NOT NULL,
    "tenant_id" INTEGER NOT NULL,
    "action" VARCHAR(16) NOT NULL,
    "reason" TEXT NOT NULL,
    "actor_account_id" INTEGER,
    "created_at" TIMESTAMPTZ(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tenant_suspension_pkey" PRIMARY KEY ("tenant_suspension_id")
);
CREATE INDEX IF NOT EXISTS "tenant_suspension_tenant_id_created_at_idx" ON "tenant_suspension"("tenant_id", "created_at");

-- `full_name` est une colonne GÉNÉRÉE (prénom + nom) : lecture seule.
CREATE TABLE IF NOT EXISTS "account" (
    "account_id" SERIAL NOT NULL,
    "login" VARCHAR(400) NOT NULL,
    "email" VARCHAR(200),
    "email_verified_at" TIMESTAMPTZ(0),
    "contact_email" VARCHAR(200),
    "password_hash" VARCHAR(256),
    "first_name" VARCHAR(50) NOT NULL,
    "last_name" VARCHAR(50) NOT NULL,
    "full_name" VARCHAR(101) GENERATED ALWAYS AS (("first_name"::text || ' '::text) || "last_name"::text) STORED,
    "locale" VARCHAR(5) NOT NULL DEFAULT 'fr',
    "must_change_pwd" BOOLEAN NOT NULL DEFAULT false,
    "is_operator" BOOLEAN NOT NULL DEFAULT false,
    "is_disabled" BOOLEAN NOT NULL DEFAULT false,
    "session_epoch" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "account_pkey" PRIMARY KEY ("account_id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "account_login_key" ON "account"("login");
CREATE UNIQUE INDEX IF NOT EXISTS "account_email_key" ON "account"("email");
CREATE INDEX IF NOT EXISTS "account_contact_email_idx" ON "account"("contact_email");

CREATE TABLE IF NOT EXISTS "account_token" (
    "account_token_id" SERIAL NOT NULL,
    "account_id" INTEGER NOT NULL,
    "purpose" VARCHAR(20) NOT NULL,
    "target_email" VARCHAR(200),
    "token_hash" VARCHAR(128) NOT NULL,
    "expires_at" TIMESTAMPTZ(0) NOT NULL,
    "used_at" TIMESTAMPTZ(0),
    "created_at" TIMESTAMPTZ(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "account_token_pkey" PRIMARY KEY ("account_token_id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "account_token_token_hash_key" ON "account_token"("token_hash");
CREATE INDEX IF NOT EXISTS "account_token_account_id_purpose_idx" ON "account_token"("account_id", "purpose");
CREATE INDEX IF NOT EXISTS "account_token_expires_at_idx" ON "account_token"("expires_at");

CREATE TABLE IF NOT EXISTS "tenant_invitation" (
    "tenant_invitation_id" SERIAL NOT NULL,
    "tenant_id" INTEGER NOT NULL,
    "email" VARCHAR(200) NOT NULL,
    "role_id" INTEGER,
    "is_admin" BOOLEAN NOT NULL DEFAULT false,
    "kind" VARCHAR(20) NOT NULL DEFAULT 'member',
    "token_hash" VARCHAR(128) NOT NULL,
    "status" VARCHAR(16) NOT NULL DEFAULT 'pending',
    "expires_at" TIMESTAMPTZ(0) NOT NULL DEFAULT (now() + '7 days'::interval),
    "invited_by_account_id" INTEGER,
    "created_at" TIMESTAMPTZ(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "accepted_at" TIMESTAMPTZ(0),
    "accepted_account_id" INTEGER,
    "support_consent_ref" VARCHAR(300),

    CONSTRAINT "tenant_invitation_pkey" PRIMARY KEY ("tenant_invitation_id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "tenant_invitation_token_hash_key" ON "tenant_invitation"("token_hash");
CREATE INDEX IF NOT EXISTS "tenant_invitation_tenant_id_status_idx" ON "tenant_invitation"("tenant_id", "status");
CREATE INDEX IF NOT EXISTS "tenant_invitation_expires_at_idx" ON "tenant_invitation"("expires_at");

CREATE TABLE IF NOT EXISTS "platform_audit" (
    "audit_id" BIGSERIAL NOT NULL,
    "actor_account_id" INTEGER,
    "action" VARCHAR(80) NOT NULL,
    "object_type" VARCHAR(50),
    "object_id" VARCHAR(100),
    "tenant_id" INTEGER,
    "reason" TEXT,
    "details" JSONB,
    "created_at" TIMESTAMPTZ(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "platform_audit_pkey" PRIMARY KEY ("audit_id")
);
CREATE INDEX IF NOT EXISTS "platform_audit_created_at_idx" ON "platform_audit"("created_at");
CREATE INDEX IF NOT EXISTS "platform_audit_tenant_id_created_at_idx" ON "platform_audit"("tenant_id", "created_at");
CREATE INDEX IF NOT EXISTS "platform_audit_actor_account_id_created_at_idx" ON "platform_audit"("actor_account_id", "created_at");

-- Tables TENANT neuves (vides) : `tenant_id` sans valeur par défaut, comme les autres.
CREATE TABLE IF NOT EXISTS "scan_agent_key" (
    "scan_agent_key_id" SERIAL NOT NULL,
    "tenant_id" INTEGER NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "key_prefix" VARCHAR(16) NOT NULL,
    "key_hash" VARCHAR(64) NOT NULL,
    "created_by_user_id" INTEGER,
    "created_at" TIMESTAMPTZ(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_used_at" TIMESTAMPTZ(0),
    "revoked_at" TIMESTAMPTZ(0),

    CONSTRAINT "scan_agent_key_pkey" PRIMARY KEY ("scan_agent_key_id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "scan_agent_key_key_hash_key" ON "scan_agent_key"("key_hash");
CREATE INDEX IF NOT EXISTS "scan_agent_key_tenant_id_idx" ON "scan_agent_key"("tenant_id");

CREATE TABLE IF NOT EXISTS "connector_root" (
    "connector_root_id" SERIAL NOT NULL,
    "tenant_id" INTEGER NOT NULL,
    "kind" VARCHAR(16) NOT NULL,
    "value" VARCHAR(1000) NOT NULL,
    "label" VARCHAR(200),
    "created_at" TIMESTAMPTZ(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "connector_root_pkey" PRIMARY KEY ("connector_root_id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "connector_root_kind_value_key" ON "connector_root"("kind", "value");
CREATE INDEX IF NOT EXISTS "connector_root_tenant_id_idx" ON "connector_root"("tenant_id");

-- Clés étrangères des tables de la plateforme (journal de l'exploitant : volontairement aucune).
DO $$ BEGIN
  ALTER TABLE "tenant_suspension" ADD CONSTRAINT "tenant_suspension_tenant_id_fkey"
    FOREIGN KEY ("tenant_id") REFERENCES "tenant"("tenant_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "account_token" ADD CONSTRAINT "account_token_account_id_fkey"
    FOREIGN KEY ("account_id") REFERENCES "account"("account_id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "tenant_invitation" ADD CONSTRAINT "tenant_invitation_tenant_id_fkey"
    FOREIGN KEY ("tenant_id") REFERENCES "tenant"("tenant_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "scan_agent_key" ADD CONSTRAINT "scan_agent_key_tenant_id_fkey"
    FOREIGN KEY ("tenant_id") REFERENCES "tenant"("tenant_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "connector_root" ADD CONSTRAINT "connector_root_tenant_id_fkey"
    FOREIGN KEY ("tenant_id") REFERENCES "tenant"("tenant_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ============================================================================
-- 2) Premier tenant : l'installation existante
-- ============================================================================
-- Nom : celui de l'organisation déjà affiché dans les e-mails s'il est renseigné. Langue et fuseau :
-- l'installation n'en enregistrait aucun en base, d'où les valeurs par défaut (français, UTC) ;
-- l'administrateur peut les corriger sur la fiche du tenant.
INSERT INTO "tenant" ("tenant_id", "name", "slug", "contact_email", "locale", "time_zone", "status")
SELECT 1,
       COALESCE(
         (SELECT NULLIF(btrim(e."org_name"), '') FROM "email_template_setting" e
           ORDER BY e."email_template_setting_id" LIMIT 1),
         'Organisation principale'),
       'principal',
       (SELECT NULLIF(btrim(e."contact_email"), '') FROM "email_template_setting" e
         ORDER BY e."email_template_setting_id" LIMIT 1),
       'fr', 'UTC', 'active'
 WHERE NOT EXISTS (SELECT 1 FROM "tenant" WHERE "slug" = 'principal');
-- La séquence reprend après le plus grand identifiant (le premier tenant a été inséré avec 1).
SELECT setval(pg_get_serial_sequence('"tenant"', 'tenant_id'), (SELECT max("tenant_id") FROM "tenant"));

-- ============================================================================
-- 3) `tenant_id` sur toutes les tables tenant
-- ============================================================================
-- Pour une table qui n'a pas encore la colonne, elle est ajoutée NOT NULL avec la valeur CONSTANTE du
-- premier tenant en défaut : PostgreSQL (>= 11) l'attribue aux lignes existantes SANS réécrire la
-- table ni déclencher de mise à jour (les journaux en ajout seul et les lignes figées par déclencheur
-- ne sont donc pas touchés), puis ce défaut est aussitôt retiré. Une colonne déjà
-- présente mais incomplète (reprise d'un essai manuel) est complétée par une mise à jour, déclencheurs
-- utilisateur suspendus le temps de cette seule instruction.
--
-- Chaque table reçoit ensuite : NOT NULL, aucune valeur par défaut, la clé étrangère `<table>_tenant_id_fkey`
-- (ON DELETE RESTRICT : un tenant qui a des données ne se supprime pas) et l'index
-- `<table>_tenant_id_idx` (pour les deux réglages à ligne unique, l'index unique de la section 6).
DO $$
DECLARE
  v_tenant integer;
  v_table text;
  v_has_null boolean;
  v_tables text[] := ARRAY[
    'acquisition_batch', 'analytics_target', 'app_group', 'app_user', 'app_user_group',
    'asst_conversation', 'asst_message', 'asst_proposal', 'asst_user_budget',
    'classification_plan', 'confidentialite', 'data_change_audit', 'destruction_mode', 'document',
    'document_access_inquiry', 'document_file', 'document_life_cycle', 'document_metadata_value',
    'document_permission', 'document_seal', 'document_type', 'document_type_life_cycle',
    'document_type_permission', 'document_type_setting', 'document_version', 'dossier',
    'dossier_exit_motive', 'email_template_setting', 'external_entity',
    'external_entity_custom_property', 'external_entity_custom_value', 'external_entity_type',
    'file_type', 'final_fate', 'ged_ai_decision', 'ged_ai_masking_rule', 'ged_ai_setting',
    'ged_document_chunk', 'ged_source_connector', 'ged_source_item', 'ged_source_sync_run',
    'ged_space', 'ged_space_document', 'ged_space_member', 'ged_version_info', 'lending_document',
    'lending_document_comment', 'lending_document_detail', 'lending_motive', 'location', 'mail',
    'mail_action_log', 'mail_comment', 'mail_confidentialite', 'mail_depart_type', 'mail_document',
    'mail_inputation', 'mail_inputation_type', 'mail_nature', 'mail_objet', 'mail_permission',
    'mail_scanned_document', 'metadata', 'metadata_document_type', 'metadata_list_item',
    'navigation_audit', 'notification', 'organigramme', 'role', 'role_menu_permission',
    'user_setting', 'wf_agent_config', 'wf_agent_config_tool', 'wf_budget', 'wf_definition',
    'wf_definition_version', 'wf_eval_case', 'wf_eval_run', 'wf_eval_set', 'wf_event_log',
    'wf_inbox_item', 'wf_instance', 'wf_task', 'wf_timer', 'wf_tool_grant', 'wf_trigger'
  ];
BEGIN
  SELECT "tenant_id" INTO STRICT v_tenant FROM "tenant" WHERE "slug" = 'principal';
  FOREACH v_table IN ARRAY v_tables LOOP
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                    WHERE table_schema = current_schema() AND table_name = v_table AND column_name = 'tenant_id') THEN
      EXECUTE format('ALTER TABLE %I ADD COLUMN "tenant_id" INTEGER NOT NULL DEFAULT %s', v_table, v_tenant);
    ELSE
      EXECUTE format('SELECT EXISTS (SELECT 1 FROM %I WHERE "tenant_id" IS NULL)', v_table) INTO v_has_null;
      IF v_has_null THEN
        EXECUTE format('ALTER TABLE %I DISABLE TRIGGER USER', v_table);
        EXECUTE format('UPDATE %I SET "tenant_id" = %s WHERE "tenant_id" IS NULL', v_table, v_tenant);
        EXECUTE format('ALTER TABLE %I ENABLE TRIGGER USER', v_table);
      END IF;
    END IF;
    EXECUTE format('ALTER TABLE %I ALTER COLUMN "tenant_id" SET NOT NULL', v_table);
    EXECUTE format('ALTER TABLE %I ALTER COLUMN "tenant_id" DROP DEFAULT', v_table);
    IF NOT EXISTS (SELECT 1 FROM pg_constraint
                    WHERE conrelid = format('%I', v_table)::regclass AND conname = v_table || '_tenant_id_fkey') THEN
      EXECUTE format('ALTER TABLE %I ADD CONSTRAINT %I FOREIGN KEY ("tenant_id") REFERENCES "tenant"("tenant_id") ON DELETE RESTRICT ON UPDATE CASCADE',
                     v_table, v_table || '_tenant_id_fkey');
    END IF;
    IF v_table NOT IN ('ged_ai_setting', 'email_template_setting') THEN
      EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON %I ("tenant_id")', v_table || '_tenant_id_idx', v_table);
    END IF;
  END LOOP;
END $$;

-- Index composites des listes les plus utilisées (SC-008) : le tenant d'abord.
CREATE INDEX IF NOT EXISTS "ix_acquisition_batch_tenant_scan_date" ON "acquisition_batch"("tenant_id", "scan_date");
CREATE INDEX IF NOT EXISTS "ix_document_tenant_created_at" ON "document"("tenant_id", "created_at");
CREATE INDEX IF NOT EXISTS "ix_document_tenant_dossier_id" ON "document"("tenant_id", "dossier_id");
CREATE INDEX IF NOT EXISTS "ix_document_tenant_document_type_id" ON "document"("tenant_id", "document_type_id");
CREATE INDEX IF NOT EXISTS "ix_document_tenant_is_archived_is_frozen" ON "document"("tenant_id", "is_archived", "is_frozen");
CREATE INDEX IF NOT EXISTS "ix_document_version_tenant_document_id" ON "document_version"("tenant_id", "document_id");
CREATE INDEX IF NOT EXISTS "ix_document_file_tenant_document_version_id" ON "document_file"("tenant_id", "document_version_id");
CREATE INDEX IF NOT EXISTS "ix_mail_tenant_created_at" ON "mail"("tenant_id", "created_at");
CREATE INDEX IF NOT EXISTS "ix_mail_tenant_status" ON "mail"("tenant_id", "status");
CREATE INDEX IF NOT EXISTS "ix_mail_tenant_mail_type" ON "mail"("tenant_id", "mail_type");
CREATE INDEX IF NOT EXISTS "ix_notification_tenant_recipient_user_group_id_is_read" ON "notification"("tenant_id", "recipient_user_group_id", "is_read");
CREATE INDEX IF NOT EXISTS "ix_wf_task_tenant_status_due_at" ON "wf_task"("tenant_id", "status", "due_at");
CREATE INDEX IF NOT EXISTS "ix_wf_instance_tenant_status_due_at" ON "wf_instance"("tenant_id", "status", "due_at");
CREATE INDEX IF NOT EXISTS "ix_ged_document_chunk_tenant_document_id" ON "ged_document_chunk"("tenant_id", "document_id");
CREATE INDEX IF NOT EXISTS "ix_navigation_audit_tenant_activity_at" ON "navigation_audit"("tenant_id", "activity_at");
CREATE INDEX IF NOT EXISTS "ix_data_change_audit_tenant_changed_at" ON "data_change_audit"("tenant_id", "changed_at");

-- ============================================================================
-- 4) Comptes : un compte par utilisateur existant ; `app_user` devient l'appartenance
-- ============================================================================
ALTER TABLE "app_user" ADD COLUMN IF NOT EXISTS "account_id" INTEGER;
ALTER TABLE "app_user" ADD COLUMN IF NOT EXISTS "session_epoch" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "app_user" ADD COLUMN IF NOT EXISTS "last_login_at" TIMESTAMPTZ(0);

-- Identifiant de connexion = l'identifiant actuel (unique sur l'installation, donc sur la plateforme).
-- Aucune adresse prouvée : l'ancienne adresse devient l'adresse de CONTACT, qui ne sert jamais à
-- identifier ni à rattacher un compte (FR-054). Le compte n'est pas désactivé : la désactivation
-- éventuelle reste celle de l'appartenance (`app_user.is_disabled`).
INSERT INTO "account" ("login", "email", "email_verified_at", "contact_email", "password_hash",
                       "first_name", "last_name", "locale", "must_change_pwd", "is_operator", "is_disabled", "created_at")
SELECT u."username", NULL, NULL, u."email", u."password_hash",
       u."first_name", u."last_name", u."locale", u."must_change_pwd", false, false, u."created_at"
  FROM "app_user" u
 WHERE u."account_id" IS NULL
   AND NOT EXISTS (SELECT 1 FROM "account" a WHERE a."login" = u."username")
 ORDER BY u."user_id";

UPDATE "app_user" u
   SET "account_id" = a."account_id"
  FROM "account" a
 WHERE u."account_id" IS NULL AND a."login" = u."username";

ALTER TABLE "app_user" ALTER COLUMN "account_id" SET NOT NULL;
ALTER TABLE "app_user" ALTER COLUMN "account_id" DROP DEFAULT;
DO $$ BEGIN
  ALTER TABLE "app_user" ADD CONSTRAINT "app_user_account_id_fkey"
    FOREIGN KEY ("account_id") REFERENCES "account"("account_id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE INDEX IF NOT EXISTS "app_user_account_id_idx" ON "app_user"("account_id");
CREATE UNIQUE INDEX IF NOT EXISTS "app_user_tenant_id_account_id_key" ON "app_user"("tenant_id", "account_id");

-- ============================================================================
-- 5) Unicités : de l'installation au tenant
-- ============================================================================
-- Seules les unicités qui valaient pour TOUTE l'installation deviennent (tenant, ...). Celles qui
-- portent déjà une clé propre à une ligne d'un tenant (ex. (document_id, version_number)) restent
-- telles quelles : elles sont de fait internes au tenant.

-- Identifiant : unique dans le tenant (l'unicité sur la plateforme est `account.login`).
DROP INDEX IF EXISTS "app_user_username_key";
CREATE UNIQUE INDEX IF NOT EXISTS "app_user_tenant_id_username_key" ON "app_user"("tenant_id", "username");
-- Extension d'un type de fichier : une valeur créée automatiquement n'apparaît que dans son tenant.
DROP INDEX IF EXISTS "file_type_extension_key";
CREATE UNIQUE INDEX IF NOT EXISTS "file_type_tenant_id_extension_key" ON "file_type"("tenant_id", "extension");
-- Cibles chiffrées des tableaux de bord.
DROP INDEX IF EXISTS "analytics_target_scope_scope_ref_id_period_kind_period_star_key";
CREATE UNIQUE INDEX IF NOT EXISTS "analytics_target_tenant_scope_period_key"
  ON "analytics_target"("tenant_id", "scope", "scope_ref_id", "period_kind", "period_start", "metric");

-- Uniques partiels et sur expression (SQL brut des migrations d'origine) : même nom, même filtre,
-- même expression, le tenant en tête. Un index est reconstruit seulement s'il ne porte pas encore
-- `tenant_id` (ré-exécution sans reconstruction) ; `p_if_exists` : ne crée pas un index qui n'existait
-- pas (index posés hors migration, par exemple par prisma/sql/analytics.sql).
CREATE OR REPLACE FUNCTION pg_temp.mt_tenant_unique(p_name text, p_ddl text, p_if_exists boolean DEFAULT false)
RETURNS void AS $$
DECLARE
  v_def text;
BEGIN
  SELECT indexdef INTO v_def FROM pg_indexes WHERE schemaname = current_schema() AND indexname = p_name;
  IF v_def IS NOT NULL AND v_def LIKE '%tenant_id%' THEN
    RETURN;
  END IF;
  IF v_def IS NULL AND p_if_exists THEN
    RETURN;
  END IF;
  EXECUTE format('DROP INDEX IF EXISTS %I', p_name);
  EXECUTE p_ddl;
END;
$$ LANGUAGE plpgsql;

-- Docu-Archives / référentiels (libellés actifs, sans égard à la casse ni aux espaces quand c'était le cas).
SELECT pg_temp.mt_tenant_unique('ux_document_type_label_active',
  'CREATE UNIQUE INDEX "ux_document_type_label_active" ON "document_type" ("tenant_id", "label") WHERE "is_active"');
SELECT pg_temp.mt_tenant_unique('ux_dossier_label_active',
  'CREATE UNIQUE INDEX "ux_dossier_label_active" ON "dossier" ("tenant_id", "label") WHERE "is_active"');
SELECT pg_temp.mt_tenant_unique('confidentialite_rank_active_key',
  'CREATE UNIQUE INDEX "confidentialite_rank_active_key" ON "confidentialite" ("tenant_id", "rank") WHERE "is_active"');
SELECT pg_temp.mt_tenant_unique('confidentialite_label_active_key',
  'CREATE UNIQUE INDEX "confidentialite_label_active_key" ON "confidentialite" ("tenant_id", lower(replace(("label")::text, '' ''::text, ''''::text))) WHERE "is_active"');
SELECT pg_temp.mt_tenant_unique('ux_destruction_mode_label_active',
  'CREATE UNIQUE INDEX "ux_destruction_mode_label_active" ON "destruction_mode" ("tenant_id", lower(replace(("label")::text, '' ''::text, ''''::text))) WHERE "is_active"');
SELECT pg_temp.mt_tenant_unique('ux_final_fate_label_active',
  'CREATE UNIQUE INDEX "ux_final_fate_label_active" ON "final_fate" ("tenant_id", lower(replace(("label")::text, '' ''::text, ''''::text))) WHERE "is_active"');
SELECT pg_temp.mt_tenant_unique('ux_lending_motive_label_active',
  'CREATE UNIQUE INDEX "ux_lending_motive_label_active" ON "lending_motive" ("tenant_id", lower(replace(("label")::text, '' ''::text, ''''::text))) WHERE "is_active"');
SELECT pg_temp.mt_tenant_unique('ux_metadata_label_active',
  'CREATE UNIQUE INDEX "ux_metadata_label_active" ON "metadata" ("tenant_id", lower(replace(("label")::text, '' ''::text, ''''::text))) WHERE "is_active"');
-- `ux_metadata_list_item_label_active` (metadata_id, libellé) reste tel quel : la métadonnée est déjà
-- propre au tenant.

-- Docu-Courriers (libellés actifs ; numéro de référence par type de départ).
SELECT pg_temp.mt_tenant_unique('ux_mail_nature_label_active',
  'CREATE UNIQUE INDEX "ux_mail_nature_label_active" ON "mail_nature" ("tenant_id", lower(replace(("label")::text, '' ''::text, ''''::text))) WHERE "is_active"');
SELECT pg_temp.mt_tenant_unique('ux_mail_objet_label_active',
  'CREATE UNIQUE INDEX "ux_mail_objet_label_active" ON "mail_objet" ("tenant_id", lower(replace(("label")::text, '' ''::text, ''''::text))) WHERE "is_active"');
SELECT pg_temp.mt_tenant_unique('ux_mail_inputation_type_label_active',
  'CREATE UNIQUE INDEX "ux_mail_inputation_type_label_active" ON "mail_inputation_type" ("tenant_id", lower(replace(("label")::text, '' ''::text, ''''::text))) WHERE "is_active"');
SELECT pg_temp.mt_tenant_unique('ux_mail_depart_type_label_active',
  'CREATE UNIQUE INDEX "ux_mail_depart_type_label_active" ON "mail_depart_type" ("tenant_id", lower(replace(("label")::text, '' ''::text, ''''::text))) WHERE "is_active"');
SELECT pg_temp.mt_tenant_unique('ux_mail_confidentialite_label_active',
  'CREATE UNIQUE INDEX "ux_mail_confidentialite_label_active" ON "mail_confidentialite" ("tenant_id", lower(replace(("label")::text, '' ''::text, ''''::text))) WHERE "is_active"');
SELECT pg_temp.mt_tenant_unique('ux_external_entity_type_label_active',
  'CREATE UNIQUE INDEX "ux_external_entity_type_label_active" ON "external_entity_type" ("tenant_id", lower(replace(("label")::text, '' ''::text, ''''::text))) WHERE "is_active"');
SELECT pg_temp.mt_tenant_unique('ux_eecp_label_active',
  'CREATE UNIQUE INDEX "ux_eecp_label_active" ON "external_entity_custom_property" ("tenant_id", lower(replace(("label")::text, '' ''::text, ''''::text))) WHERE "is_active"');
SELECT pg_temp.mt_tenant_unique('ux_mail_nreference_per_type',
  'CREATE UNIQUE INDEX "ux_mail_nreference_per_type" ON "mail" ("tenant_id", "mail_depart_type_id", "n_reference") WHERE "n_reference" IS NOT NULL AND "mail_depart_type_id" IS NOT NULL');

-- Docu-Flow (nom de workflow non archivé ; ligne globale du plafond de coût) — cf. prisma/sql/wf.sql.
SELECT pg_temp.mt_tenant_unique('ux_wf_definition_name_active',
  'CREATE UNIQUE INDEX "ux_wf_definition_name_active" ON "wf_definition" ("tenant_id", lower("name")) WHERE "status" <> 2');
SELECT pg_temp.mt_tenant_unique('ux_wf_budget_global',
  'CREATE UNIQUE INDEX "ux_wf_budget_global" ON "wf_budget" ("tenant_id") WHERE "definition_id" IS NULL');

-- Couche analytique (index posé par prisma/sql/analytics.sql, s'il l'a été).
SELECT pg_temp.mt_tenant_unique('ux_target_global_period',
  'CREATE UNIQUE INDEX "ux_target_global_period" ON "analytics_target" ("tenant_id", "period_kind", "period_start", "metric") WHERE "scope" = ''global''',
  true);

-- ============================================================================
-- 6) Réglages à ligne unique -> une ligne par tenant
-- ============================================================================
-- La ligne existante (identifiant 1) devient celle du premier tenant ; l'identifiant passe en
-- auto-incrément pour que d'autres tenants aient la leur. Lecture et écriture par `tenant_id`.
ALTER TABLE "ged_ai_setting" DROP CONSTRAINT IF EXISTS "ck_ged_ai_setting_singleton";
CREATE SEQUENCE IF NOT EXISTS "ged_ai_setting_ged_ai_setting_id_seq" AS INTEGER
  OWNED BY "ged_ai_setting"."ged_ai_setting_id";
ALTER TABLE "ged_ai_setting" ALTER COLUMN "ged_ai_setting_id" SET DEFAULT nextval('ged_ai_setting_ged_ai_setting_id_seq');
SELECT setval('ged_ai_setting_ged_ai_setting_id_seq',
              COALESCE((SELECT max("ged_ai_setting_id") FROM "ged_ai_setting"), 1),
              (SELECT count(*) > 0 FROM "ged_ai_setting"));
CREATE UNIQUE INDEX IF NOT EXISTS "ged_ai_setting_tenant_id_key" ON "ged_ai_setting"("tenant_id");

ALTER TABLE "email_template_setting" DROP CONSTRAINT IF EXISTS "ck_email_template_setting_singleton";
CREATE SEQUENCE IF NOT EXISTS "email_template_setting_email_template_setting_id_seq" AS INTEGER
  OWNED BY "email_template_setting"."email_template_setting_id";
ALTER TABLE "email_template_setting" ALTER COLUMN "email_template_setting_id"
  SET DEFAULT nextval('email_template_setting_email_template_setting_id_seq');
SELECT setval('email_template_setting_email_template_setting_id_seq',
              COALESCE((SELECT max("email_template_setting_id") FROM "email_template_setting"), 1),
              (SELECT count(*) > 0 FROM "email_template_setting"));
CREATE UNIQUE INDEX IF NOT EXISTS "email_template_setting_tenant_id_key" ON "email_template_setting"("tenant_id");

-- `wf_budget` : la ligne globale (sans workflow) devient celle de chaque tenant — index
-- `ux_wf_budget_global` refait en section 5. Aucune ligne n'est créée ici : les lignes par défaut d'un
-- nouveau tenant relèvent de son jeu de départ.

-- ============================================================================
-- 7) SQL brut de la plateforme (copie à l'identique de prisma/sql/platform.sql)
-- ============================================================================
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

-- ============================================================================
-- 8) Garde-fous qui lisent d'autres lignes : le tenant compte (copie de wf.sql / asst.sql)
-- ============================================================================
-- Docu-Flow : l'autonomie « autonome » exige un workflow faible risque ET un run réussi DU MÊME TENANT.
CREATE OR REPLACE FUNCTION wf_agent_config_autonomy_guard() RETURNS trigger AS $$
BEGIN
  IF NEW."autonomy_level" = 2 THEN
    IF NOT EXISTS (
      SELECT 1
        FROM "wf_definition_version" v
        JOIN "wf_definition" d ON d."wf_definition_id" = v."definition_id"
       WHERE v."wf_definition_version_id" = NEW."definition_version_id" AND d."is_low_risk"
         AND d."tenant_id" = NEW."tenant_id"  -- le workflow est celui du tenant de la configuration
    ) THEN
      RAISE EXCEPTION 'autonomie « autonome » refusée : le workflow n''est pas marqué faible risque'
        USING ERRCODE = 'check_violation';
    END IF;
    IF NOT EXISTS (
      SELECT 1
        FROM "wf_eval_run" r
        JOIN "wf_eval_set" s ON s."wf_eval_set_id" = r."eval_set_id"
        JOIN "wf_definition_version" v ON v."wf_definition_version_id" = r."definition_version_id"
       WHERE r."eval_set_id" = NEW."eval_set_id"
         AND s."definition_id" = v."definition_id"  -- le jeu appartient bien au workflow
         AND r."definition_version_id" = NEW."definition_version_id"
         AND r."status" = 1 AND r."passed"
         AND s."is_active"
         AND r."required_accuracy" >= s."min_accuracy"  -- seuil non abaissé après coup
         AND r."total_cases" > 0
         AND r."tenant_id" = NEW."tenant_id" AND s."tenant_id" = NEW."tenant_id"  -- preuve du même tenant
    ) THEN
      RAISE EXCEPTION 'autonomie « autonome » refusée : aucun run d''évaluation réussi pour cette version'
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Assistant : message, conversation et proposition sont du même tenant.
CREATE OR REPLACE FUNCTION asst_proposal_guard_insert() RETURNS trigger AS $$
DECLARE
  v_msg_conversation bigint;
  v_user integer;
  v_group integer;
  v_tenant integer;
BEGIN
  IF NEW."status" <> 0 OR NEW."row_version" <> 0
     OR NEW."confirmed_at" IS NOT NULL OR NEW."finished_at" IS NOT NULL
     OR NEW."result" IS NOT NULL OR NEW."error_code" IS NOT NULL OR NEW."error_message" IS NOT NULL THEN
    RAISE EXCEPTION 'asst_proposal : une proposition naît à l''état proposée (status 0, row_version 0, sans date de confirmation/clôture, résultat ni erreur)'
      USING ERRCODE = 'check_violation';
  END IF;
  -- Cohérence des rattachements : le message appartient à la conversation, qui appartient à l'acteur,
  -- et tous trois sont du même tenant.
  -- Un parent inexistant est laissé aux clés étrangères (erreur foreign_key_violation).
  SELECT "conversation_id", "tenant_id" INTO v_msg_conversation, v_tenant FROM "asst_message" WHERE "asst_message_id" = NEW."message_id";
  IF FOUND AND (v_msg_conversation <> NEW."conversation_id" OR v_tenant <> NEW."tenant_id") THEN
    RAISE EXCEPTION 'asst_proposal : le message % n''appartient pas à la conversation % de ce tenant', NEW."message_id", NEW."conversation_id"
      USING ERRCODE = 'check_violation';
  END IF;
  SELECT "user_id", "user_group_id", "tenant_id" INTO v_user, v_group, v_tenant FROM "asst_conversation"
    WHERE "asst_conversation_id" = NEW."conversation_id";
  IF FOUND AND (v_user <> NEW."user_id" OR v_group <> NEW."user_group_id" OR v_tenant <> NEW."tenant_id") THEN
    RAISE EXCEPTION 'asst_proposal : user_id, user_group_id et tenant_id doivent être ceux de la conversation %', NEW."conversation_id"
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 9) Documentation en base
-- ============================================================================
COMMENT ON TABLE "tenant" IS 'Organisation cliente (socle multi-tenant). L''identifiant court (slug) est immuable.';
COMMENT ON TABLE "account" IS 'Identité d''une personne sur la plateforme ; ses appartenances sont les lignes app_user qui la désignent.';
COMMENT ON COLUMN "account"."email" IS 'Adresse PROUVÉE uniquement (NULL tant qu''aucune preuve). Jamais l''adresse de contact.';
COMMENT ON COLUMN "account"."contact_email" IS 'Adresse de contact NON prouvée : ne sert jamais à identifier ni à rattacher un compte.';
COMMENT ON COLUMN "app_user"."account_id" IS 'Compte de cette appartenance (socle multi-tenant).';
COMMENT ON COLUMN "app_user"."username" IS 'Copie de compatibilité de account.login, unique dans le tenant ; à retirer par le lot utilisateurs.';
COMMENT ON TABLE "platform_audit" IS 'Journal des actions de l''exploitant, en ajout seul, invisible des tenants.';
