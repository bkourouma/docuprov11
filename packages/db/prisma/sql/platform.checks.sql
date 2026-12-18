-- ============================================================================
-- Socle multi-tenant — vérification rejouable du cloisonnement en base et des objets de
-- prisma/sql/platform.sql. Prérequis : migration 20261218120000_multi_tenant appliquée.
-- Exécution (le script s'arrête à la première erreur, puis ANNULE tout : aucune donnée n'est conservée) :
--   psql -v ON_ERROR_STOP=1 -f packages/db/prisma/sql/platform.checks.sql <base>
-- Chaque cas affiche « OK : ... » ; à la fin « TOUS LES CAS PASSENT ». Un écart lève une exception.
-- Le jeu d'essai crée ses propres tenants (`essai-a`, `essai-b`) : il ne dépend d'aucune donnée.
-- ============================================================================
\set ON_ERROR_STOP on
\set QUIET on
SET client_min_messages = notice;

BEGIN;

CREATE TEMP TABLE mt_check_counter (n int NOT NULL);
INSERT INTO mt_check_counter VALUES (0);

-- Exécute `stmt` : doit réussir et toucher au moins une ligne.
CREATE FUNCTION pg_temp.expect_ok(label text, stmt text) RETURNS void AS $$
DECLARE rc bigint;
BEGIN
  EXECUTE stmt;
  GET DIAGNOSTICS rc = ROW_COUNT;
  IF rc = 0 THEN
    RAISE EXCEPTION 'ECHEC : % : l''instruction n''a touché aucune ligne', label;
  END IF;
  UPDATE mt_check_counter SET n = n + 1;
  RAISE NOTICE 'OK : %', label;
END;
$$ LANGUAGE plpgsql;

-- Exécute `stmt` : doit être refusé avec le SQLSTATE attendu (23502 not null, 23505 unique,
-- 23514 check, 23001 restrict...).
CREATE FUNCTION pg_temp.expect_error(label text, stmt text, expected_state text) RETURNS void AS $$
BEGIN
  BEGIN
    EXECUTE stmt;
  EXCEPTION WHEN OTHERS THEN
    IF SQLSTATE <> expected_state THEN
      RAISE EXCEPTION 'ECHEC : % : SQLSTATE % reçu, % attendu (%)', label, SQLSTATE, expected_state, SQLERRM;
    END IF;
    UPDATE mt_check_counter SET n = n + 1;
    RAISE NOTICE 'OK : % (refusé : %)', label, SQLERRM;
    RETURN;
  END;
  RAISE EXCEPTION 'ECHEC : % aurait dû être refusé', label;
END;
$$ LANGUAGE plpgsql;

CREATE FUNCTION pg_temp.expect_true(label text, cond boolean) RETURNS void AS $$
BEGIN
  IF cond IS NOT TRUE THEN
    RAISE EXCEPTION 'ECHEC : %', label;
  END IF;
  UPDATE mt_check_counter SET n = n + 1;
  RAISE NOTICE 'OK : %', label;
END;
$$ LANGUAGE plpgsql;

-- Identifiant d'un tenant d'essai par son identifiant court.
CREATE FUNCTION pg_temp.t(p_slug text) RETURNS integer AS $$
  SELECT "tenant_id" FROM "tenant" WHERE "slug" = p_slug;
$$ LANGUAGE sql;

-- Jeu d'essai : deux tenants --------------------------------------------------------------------
INSERT INTO "tenant" ("name", "slug") VALUES ('Essai A', 'essai-a'), ('Essai B', 'essai-b');

-- ===========================================================================
-- A. Tenant : unicité, identifiant court, état
-- ===========================================================================
SELECT pg_temp.expect_error('tenant : nom déjà pris (casse et espaces ignorés) refusé',
  $q$INSERT INTO "tenant" ("name", "slug") VALUES ('  essai a ', 'essai-c')$q$, '23505');
SELECT pg_temp.expect_error('tenant : identifiant court déjà pris refusé',
  $q$INSERT INTO "tenant" ("name", "slug") VALUES ('Essai C', 'essai-a')$q$, '23505');
SELECT pg_temp.expect_error('tenant : identifiant court mal formé refusé',
  $q$INSERT INTO "tenant" ("name", "slug") VALUES ('Essai C', 'Essai C')$q$, '23514');
SELECT pg_temp.expect_error('tenant : état inconnu refusé',
  $q$UPDATE "tenant" SET "status" = 'deleted' WHERE "slug" = 'essai-a'$q$, '23514');
SELECT pg_temp.expect_error('tenant : identifiant court immuable',
  $q$UPDATE "tenant" SET "slug" = 'essai-z' WHERE "slug" = 'essai-a'$q$, '23001');
SELECT pg_temp.expect_ok('tenant : nom et état modifiables',
  $q$UPDATE "tenant" SET "name" = 'Essai A bis', "status" = 'suspended' WHERE "slug" = 'essai-a'$q$);
SELECT pg_temp.expect_error('tenant : suspension sans motif refusée',
  $q$INSERT INTO "tenant_suspension" ("tenant_id", "action", "reason") VALUES (pg_temp.t('essai-a'), 'suspend', '  ')$q$, '23514');
SELECT pg_temp.expect_ok('tenant : suspension motivée acceptée',
  $q$INSERT INTO "tenant_suspension" ("tenant_id", "action", "reason") VALUES (pg_temp.t('essai-a'), 'suspend', 'Impayé')$q$);

-- ===========================================================================
-- B. Toute écriture tenant exige un tenant (aucune valeur par défaut)
-- ===========================================================================
SELECT pg_temp.expect_error('dossier sans tenant refusé',
  $q$INSERT INTO "dossier" ("label", "path") VALUES ('Sans tenant', '/x')$q$, '23502');
SELECT pg_temp.expect_error('document sans tenant refusé',
  $q$INSERT INTO "document" ("label") VALUES ('Sans tenant')$q$, '23502');
SELECT pg_temp.expect_error('nature de courrier sans tenant refusée',
  $q$INSERT INTO "mail_nature" ("label") VALUES ('Sans tenant')$q$, '23502');
SELECT pg_temp.expect_error('tenant inexistant refusé (clé étrangère)',
  $q$INSERT INTO "dossier" ("tenant_id", "label", "path") VALUES (-1, 'Fantôme', '/x')$q$, '23503');

-- ===========================================================================
-- C. Unicités métier : par tenant
-- ===========================================================================
SELECT pg_temp.expect_ok('dossier « Contrats » dans A',
  $q$INSERT INTO "dossier" ("tenant_id", "label", "path") VALUES (pg_temp.t('essai-a'), 'Contrats', '/1')$q$);
SELECT pg_temp.expect_ok('même libellé de dossier accepté dans B',
  $q$INSERT INTO "dossier" ("tenant_id", "label", "path") VALUES (pg_temp.t('essai-b'), 'Contrats', '/1')$q$);
SELECT pg_temp.expect_error('même libellé de dossier actif refusé dans A',
  $q$INSERT INTO "dossier" ("tenant_id", "label", "path") VALUES (pg_temp.t('essai-a'), 'Contrats', '/2')$q$, '23505');

SELECT pg_temp.expect_ok('type de document « Facture » dans A et B',
  $q$INSERT INTO "document_type" ("tenant_id", "label") VALUES (pg_temp.t('essai-a'), 'Facture'), (pg_temp.t('essai-b'), 'Facture')$q$);
SELECT pg_temp.expect_error('type de document en double refusé dans A',
  $q$INSERT INTO "document_type" ("tenant_id", "label") VALUES (pg_temp.t('essai-a'), 'Facture')$q$, '23505');

SELECT pg_temp.expect_ok('nature de courrier « Lettre » dans A et B',
  $q$INSERT INTO "mail_nature" ("tenant_id", "label") VALUES (pg_temp.t('essai-a'), 'Lettre'), (pg_temp.t('essai-b'), 'Lettre')$q$);
SELECT pg_temp.expect_error('nature de courrier en double (casse, espaces) refusée dans B',
  $q$INSERT INTO "mail_nature" ("tenant_id", "label") VALUES (pg_temp.t('essai-b'), 'LET TRE')$q$, '23505');

SELECT pg_temp.expect_ok('niveau de confidentialité de rang 1 dans A et B',
  $q$INSERT INTO "confidentialite" ("tenant_id", "label", "rank") VALUES (pg_temp.t('essai-a'), 'Interne', 1), (pg_temp.t('essai-b'), 'Interne', 1)$q$);
SELECT pg_temp.expect_error('deux niveaux actifs de même rang refusés dans A',
  $q$INSERT INTO "confidentialite" ("tenant_id", "label", "rank") VALUES (pg_temp.t('essai-a'), 'Autre', 1)$q$, '23505');

SELECT pg_temp.expect_ok('même extension dans A et B',
  $q$INSERT INTO "file_type" ("tenant_id", "extension", "friendly_name") VALUES (pg_temp.t('essai-a'), '.essai', 'Essai'), (pg_temp.t('essai-b'), '.essai', 'Essai')$q$);
SELECT pg_temp.expect_error('extension en double refusée dans A',
  $q$INSERT INTO "file_type" ("tenant_id", "extension", "friendly_name") VALUES (pg_temp.t('essai-a'), '.essai', 'Doublon')$q$, '23505');

SELECT pg_temp.expect_ok('workflow « Validation » dans A et B',
  $q$INSERT INTO "wf_definition" ("tenant_id", "name") VALUES (pg_temp.t('essai-a'), 'Validation'), (pg_temp.t('essai-b'), 'Validation')$q$);
SELECT pg_temp.expect_error('nom de workflow en double refusé dans A',
  $q$INSERT INTO "wf_definition" ("tenant_id", "name") VALUES (pg_temp.t('essai-a'), 'VALIDATION')$q$, '23505');

-- Numéro de référence d'un courrier de départ : par (tenant, type de départ).
INSERT INTO "mail_depart_type" ("tenant_id", "label") VALUES (pg_temp.t('essai-a'), 'Note'), (pg_temp.t('essai-b'), 'Note');
-- Même nom de rôle dans A et B (aucune unicité de nom de rôle en base, ni avant ni après le socle).
INSERT INTO "role" ("tenant_id", "name") VALUES (pg_temp.t('essai-a'), 'Secrétariat'), (pg_temp.t('essai-b'), 'Secrétariat');
SELECT pg_temp.expect_ok('courrier n° 2026-001 dans A',
  $q$INSERT INTO "mail" ("tenant_id", "title", "mail_date", "mail_type", "n_reference", "mail_depart_type_id", "destinataire_role_id")
     SELECT pg_temp.t('essai-a'), 'Départ', DATE '2026-12-18', 1, '2026-001', "mail_depart_type_id",
            (SELECT "role_id" FROM "role" WHERE "tenant_id" = pg_temp.t('essai-a'))
       FROM "mail_depart_type" WHERE "tenant_id" = pg_temp.t('essai-a')$q$);
SELECT pg_temp.expect_ok('même numéro accepté dans B',
  $q$INSERT INTO "mail" ("tenant_id", "title", "mail_date", "mail_type", "n_reference", "mail_depart_type_id", "destinataire_role_id")
     SELECT pg_temp.t('essai-b'), 'Départ', DATE '2026-12-18', 1, '2026-001', "mail_depart_type_id",
            (SELECT "role_id" FROM "role" WHERE "tenant_id" = pg_temp.t('essai-b'))
       FROM "mail_depart_type" WHERE "tenant_id" = pg_temp.t('essai-b')$q$);
SELECT pg_temp.expect_error('même numéro refusé dans A',
  $q$INSERT INTO "mail" ("tenant_id", "title", "mail_date", "mail_type", "n_reference", "mail_depart_type_id", "destinataire_role_id")
     SELECT pg_temp.t('essai-a'), 'Départ bis', DATE '2026-12-18', 1, '2026-001', "mail_depart_type_id",
            (SELECT "role_id" FROM "role" WHERE "tenant_id" = pg_temp.t('essai-a'))
       FROM "mail_depart_type" WHERE "tenant_id" = pg_temp.t('essai-a')$q$, '23505');

-- ===========================================================================
-- D. Réglages : une ligne par tenant
-- ===========================================================================
SELECT pg_temp.expect_ok('réglage IA de A et de B',
  $q$INSERT INTO "ged_ai_setting" ("tenant_id") VALUES (pg_temp.t('essai-a')), (pg_temp.t('essai-b'))$q$);
SELECT pg_temp.expect_error('second réglage IA refusé pour A',
  $q$INSERT INTO "ged_ai_setting" ("tenant_id") VALUES (pg_temp.t('essai-a'))$q$, '23505');
SELECT pg_temp.expect_ok('présentation des e-mails de A et de B',
  $q$INSERT INTO "email_template_setting" ("tenant_id", "org_name") VALUES (pg_temp.t('essai-a'), 'A'), (pg_temp.t('essai-b'), 'B')$q$);
SELECT pg_temp.expect_error('seconde présentation des e-mails refusée pour B',
  $q$INSERT INTO "email_template_setting" ("tenant_id") VALUES (pg_temp.t('essai-b'))$q$, '23505');
SELECT pg_temp.expect_ok('plafond global des agents de A et de B',
  $q$INSERT INTO "wf_budget" ("tenant_id") VALUES (pg_temp.t('essai-a')), (pg_temp.t('essai-b'))$q$);
SELECT pg_temp.expect_error('second plafond global refusé pour A',
  $q$INSERT INTO "wf_budget" ("tenant_id") VALUES (pg_temp.t('essai-a'))$q$, '23505');

-- ===========================================================================
-- E. Comptes et appartenances
-- ===========================================================================
SELECT pg_temp.expect_ok('appartenance sans compte : le compte est créé (compatibilité)',
  $q$INSERT INTO "app_user" ("tenant_id", "username", "first_name", "last_name", "email", "password_hash", "locale")
     VALUES (pg_temp.t('essai-a'), 'essai.libre', 'Awa', 'Diallo', 'awa@exemple.test', 'hash-1', 'en')$q$);
SELECT pg_temp.expect_true('compte créé : identifiant libre, adresse de contact non prouvée, nom généré',
  (SELECT a."login" = 'essai.libre' AND a."email" IS NULL AND a."email_verified_at" IS NULL
          AND a."contact_email" = 'awa@exemple.test' AND a."password_hash" = 'hash-1' AND a."locale" = 'en'
          AND a."full_name" = 'Awa Diallo' AND NOT a."is_operator"
     FROM "app_user" u JOIN "account" a USING ("account_id") WHERE u."username" = 'essai.libre'));
SELECT pg_temp.expect_error('compte sans adresse prouvée : seconde appartenance refusée',
  $q$INSERT INTO "app_user" ("tenant_id", "account_id", "username", "first_name", "last_name")
     SELECT pg_temp.t('essai-b'), "account_id", 'essai.libre', 'Awa', 'Diallo' FROM "app_user" WHERE "username" = 'essai.libre'$q$, '23514');
SELECT pg_temp.expect_error('identifiant libre déjà pris sur la plateforme refusé',
  $q$INSERT INTO "app_user" ("tenant_id", "username", "first_name", "last_name") VALUES (pg_temp.t('essai-b'), 'essai.libre', 'X', 'Y')$q$, '23505');

SELECT pg_temp.expect_ok('compte à adresse prouvée',
  $q$INSERT INTO "account" ("login", "email", "email_verified_at", "first_name", "last_name")
     VALUES ('moussa@exemple.test', 'moussa@exemple.test', now(), 'Moussa', 'Koné')$q$);
SELECT pg_temp.expect_ok('adresse prouvée : appartenance à A et à B, même identifiant local dans les deux',
  $q$INSERT INTO "app_user" ("tenant_id", "account_id", "username", "first_name", "last_name")
     SELECT t."tenant_id", a."account_id", 'mkone', 'Moussa', 'Koné'
       FROM "account" a, "tenant" t WHERE a."login" = 'moussa@exemple.test' AND t."slug" IN ('essai-a', 'essai-b')$q$);
SELECT pg_temp.expect_error('deux appartenances du même compte au même tenant refusées',
  $q$INSERT INTO "app_user" ("tenant_id", "account_id", "username", "first_name", "last_name")
     SELECT pg_temp.t('essai-a'), "account_id", 'mkone2', 'Moussa', 'Koné' FROM "account" WHERE "login" = 'moussa@exemple.test'$q$, '23505');
SELECT pg_temp.expect_error('identifiant local en double dans un tenant refusé',
  $q$INSERT INTO "app_user" ("tenant_id", "username", "first_name", "last_name") VALUES (pg_temp.t('essai-a'), 'mkone', 'Autre', 'Personne')$q$, '23505');
SELECT pg_temp.expect_error('compte rattaché à deux tenants : l''adresse prouvée ne se retire pas',
  $q$UPDATE "account" SET "email" = NULL, "email_verified_at" = NULL WHERE "login" = 'moussa@exemple.test'$q$, '23514');
SELECT pg_temp.expect_error('adresse prouvée sans date de preuve refusée',
  $q$INSERT INTO "account" ("login", "email", "first_name", "last_name") VALUES ('a@exemple.test', 'a@exemple.test', 'A', 'B')$q$, '23514');
SELECT pg_temp.expect_error('adresse prouvée différente de l''identifiant refusée',
  $q$INSERT INTO "account" ("login", "email", "email_verified_at", "first_name", "last_name") VALUES ('b.libre', 'b@exemple.test', now(), 'A', 'B')$q$, '23514');
SELECT pg_temp.expect_error('adresse prouvée déjà portée par un autre compte refusée',
  $q$INSERT INTO "account" ("login", "email", "email_verified_at", "first_name", "last_name") VALUES ('moussa@exemple.test', 'moussa@exemple.test', now(), 'A', 'B')$q$, '23505');
SELECT pg_temp.expect_error('adresse prouvée non normalisée (majuscules) refusée',
  $q$INSERT INTO "account" ("login", "email", "email_verified_at", "first_name", "last_name") VALUES ('MOUSSA@exemple.test', 'MOUSSA@exemple.test', now(), 'A', 'B')$q$, '23514');
SELECT pg_temp.expect_error('nom complet du compte non modifiable (colonne générée)',
  $q$UPDATE "account" SET "full_name" = 'X' WHERE "login" = 'essai.libre'$q$, '428C9');

-- Compatibilité app_user -> account (jamais l'inverse).
SELECT pg_temp.expect_ok('mise à jour des copies de compatibilité',
  $q$UPDATE "app_user" SET "first_name" = 'Awa-Marie', "password_hash" = 'hash-2', "must_change_pwd" = true,
                           "email" = 'awa.m@exemple.test', "locale" = 'fr', "phone" = '0102'
     WHERE "username" = 'essai.libre'$q$);
SELECT pg_temp.expect_true('copies répercutées sur le compte',
  (SELECT a."first_name" = 'Awa-Marie' AND a."full_name" = 'Awa-Marie Diallo' AND a."password_hash" = 'hash-2'
          AND a."must_change_pwd" AND a."contact_email" = 'awa.m@exemple.test' AND a."locale" = 'fr' AND a."email" IS NULL
     FROM "account" a WHERE a."login" = 'essai.libre'));
SELECT pg_temp.expect_ok('le compte se modifie sans toucher l''appartenance',
  $q$UPDATE "account" SET "last_name" = 'Traoré' WHERE "login" = 'essai.libre'$q$);
SELECT pg_temp.expect_true('appartenance inchangée par une modification du compte',
  (SELECT "last_name" = 'Diallo' FROM "app_user" WHERE "username" = 'essai.libre'));

-- Compte partagé entre tenants (FR-053) : l'écriture d'une appartenance ne modifie pas le compte.
-- Compte « moussa » : une appartenance dans A et une dans B (section E).
SELECT pg_temp.expect_true('compte partagé : deux appartenances',
  (SELECT count(*) = 2 FROM "app_user" u JOIN "account" a USING ("account_id") WHERE a."login" = 'moussa@exemple.test'));
SELECT pg_temp.expect_ok('compte partagé : mise à jour des copies sur l''appartenance de A (acceptée, sans erreur)',
  $q$UPDATE "app_user" SET "password_hash" = 'hash-partage', "first_name" = 'Mamadou', "locale" = 'en',
                           "must_change_pwd" = true, "email" = 'autre@exemple.test'
     WHERE "tenant_id" = pg_temp.t('essai-a') AND "username" = 'mkone'$q$);
SELECT pg_temp.expect_true('compte partagé : mot de passe, nom, langue, obligation et adresse de contact inchangés',
  (SELECT a."password_hash" IS NULL AND a."first_name" = 'Moussa' AND a."full_name" = 'Moussa Koné' AND a."locale" = 'fr'
          AND NOT a."must_change_pwd" AND a."contact_email" IS NULL AND a."email" = 'moussa@exemple.test'
     FROM "account" a WHERE a."login" = 'moussa@exemple.test'));
SELECT pg_temp.expect_true('compte partagé : l''appartenance garde sa propre écriture',
  (SELECT "first_name" = 'Mamadou' AND "locale" = 'en' FROM "app_user"
    WHERE "tenant_id" = pg_temp.t('essai-a') AND "username" = 'mkone'));
-- Retour à une seule appartenance : la recopie redevient active (pour les colonnes que cette écriture
-- change ; d'où une langue différente de celle déjà posée sur l'appartenance).
SELECT pg_temp.expect_ok('compte partagé : retrait de l''appartenance de B',
  $q$DELETE FROM "app_user" WHERE "tenant_id" = pg_temp.t('essai-b') AND "username" = 'mkone'$q$);
SELECT pg_temp.expect_ok('une seule appartenance : mise à jour des copies',
  $q$UPDATE "app_user" SET "password_hash" = 'hash-seul', "first_name" = 'Moussa-Ali', "locale" = 'es',
                           "must_change_pwd" = false, "email" = 'moussa.contact@exemple.test'
     WHERE "tenant_id" = pg_temp.t('essai-a') AND "username" = 'mkone'$q$);
SELECT pg_temp.expect_true('une seule appartenance : copies de nouveau répercutées sur le compte',
  (SELECT a."password_hash" = 'hash-seul' AND a."first_name" = 'Moussa-Ali' AND a."locale" = 'es'
          AND NOT a."must_change_pwd" AND a."contact_email" = 'moussa.contact@exemple.test'
          AND a."email" = 'moussa@exemple.test'
     FROM "account" a WHERE a."login" = 'moussa@exemple.test'));

-- ===========================================================================
-- F. Invitations, jetons, raccordements
-- ===========================================================================
SELECT pg_temp.expect_ok('invitation en attente',
  $q$INSERT INTO "tenant_invitation" ("tenant_id", "email", "token_hash") VALUES (pg_temp.t('essai-a'), 'fatou@exemple.test', 'h1')$q$);
SELECT pg_temp.expect_error('seconde invitation en attente pour la même adresse (casse ignorée) refusée',
  $q$INSERT INTO "tenant_invitation" ("tenant_id", "email", "token_hash") VALUES (pg_temp.t('essai-a'), 'Fatou@Exemple.test', 'h2')$q$, '23505');
SELECT pg_temp.expect_ok('même adresse invitée par un autre tenant',
  $q$INSERT INTO "tenant_invitation" ("tenant_id", "email", "token_hash") VALUES (pg_temp.t('essai-b'), 'fatou@exemple.test', 'h3')$q$);
SELECT pg_temp.expect_true('invitation valable 7 jours par défaut',
  (SELECT "expires_at" - "created_at" BETWEEN interval '6 days 23 hours' AND interval '7 days 1 hour'
     FROM "tenant_invitation" WHERE "token_hash" = 'h1'));
SELECT pg_temp.expect_error('administrateur de dépannage sans accord écrit refusé',
  $q$INSERT INTO "tenant_invitation" ("tenant_id", "email", "token_hash", "kind", "is_admin") VALUES (pg_temp.t('essai-a'), 'aide@exemple.test', 'h4', 'support_admin', true)$q$, '23514');
SELECT pg_temp.expect_ok('administrateur de dépannage avec accord écrit',
  $q$INSERT INTO "tenant_invitation" ("tenant_id", "email", "token_hash", "kind", "is_admin", "support_consent_ref")
     VALUES (pg_temp.t('essai-a'), 'aide@exemple.test', 'h5', 'support_admin', true, 'Courrier du 2026-12-18')$q$);
SELECT pg_temp.expect_error('jeton à usage inconnu refusé',
  $q$INSERT INTO "account_token" ("account_id", "purpose", "token_hash", "expires_at")
     SELECT "account_id", 'login', 'j1', now() + interval '1 hour' FROM "account" WHERE "login" = 'essai.libre'$q$, '23514');
SELECT pg_temp.expect_ok('racine de dossier partagé attribuée à A',
  $q$INSERT INTO "connector_root" ("tenant_id", "kind", "value") VALUES (pg_temp.t('essai-a'), 'folder', '/partages/essai')$q$);
SELECT pg_temp.expect_error('même racine refusée pour B',
  $q$INSERT INTO "connector_root" ("tenant_id", "kind", "value") VALUES (pg_temp.t('essai-b'), 'folder', '/partages/essai')$q$, '23505');
SELECT pg_temp.expect_error('clé d''agent conservée en clair refusée (empreinte SHA-256 attendue)',
  $q$INSERT INTO "scan_agent_key" ("tenant_id", "name", "key_prefix", "key_hash") VALUES (pg_temp.t('essai-a'), 'Poste 1', 'ab12', 'secret')$q$, '23514');

-- ===========================================================================
-- G. Journal de l'exploitant : ajout seul
-- ===========================================================================
SELECT pg_temp.expect_ok('journal de l''exploitant : ajout',
  $q$INSERT INTO "platform_audit" ("action", "object_type", "object_id", "tenant_id", "reason")
     VALUES ('tenant.suspend', 'tenant', 'essai-a', pg_temp.t('essai-a'), 'Impayé')$q$);
SELECT pg_temp.expect_error('journal de l''exploitant : modification refusée',
  $q$UPDATE "platform_audit" SET "reason" = 'autre' WHERE "action" = 'tenant.suspend'$q$, '23001');
SELECT pg_temp.expect_error('journal de l''exploitant : suppression refusée',
  $q$DELETE FROM "platform_audit" WHERE "action" = 'tenant.suspend'$q$, '23001');
SELECT pg_temp.expect_error('journal de l''exploitant : troncature refusée',
  $q$TRUNCATE "platform_audit"$q$, '23001');

-- ===========================================================================
-- H. Garde-fou entre lignes : une proposition de l'assistant reste dans le tenant de sa conversation
-- ===========================================================================
INSERT INTO "asst_conversation" ("asst_conversation_id", "tenant_id", "user_id", "user_group_id") VALUES (990001, pg_temp.t('essai-a'), 9001, 9101);
INSERT INTO "asst_message" ("asst_message_id", "tenant_id", "conversation_id", "role", "content", "position")
VALUES (990001, pg_temp.t('essai-a'), 990001, 1, 'Je propose une action', 1);
SELECT pg_temp.expect_error('proposition rangée dans un autre tenant que sa conversation refusée',
  $q$INSERT INTO "asst_proposal" ("tenant_id", "conversation_id", "message_id", "user_id", "user_group_id", "actions", "summary", "args_hash", "expires_at")
     VALUES (pg_temp.t('essai-b'), 990001, 990001, 9001, 9101, '[{"type":"x"}]'::jsonb, 'Résumé', repeat('a', 64), now() + interval '1 hour')$q$, '23514');
SELECT pg_temp.expect_ok('proposition dans le tenant de sa conversation acceptée',
  $q$INSERT INTO "asst_proposal" ("tenant_id", "conversation_id", "message_id", "user_id", "user_group_id", "actions", "summary", "args_hash", "expires_at")
     VALUES (pg_temp.t('essai-a'), 990001, 990001, 9001, 9101, '[{"type":"x"}]'::jsonb, 'Résumé', repeat('a', 64), now() + interval '1 hour')$q$);

-- ===========================================================================
-- Bilan
-- ===========================================================================
DO $$
DECLARE total int;
BEGIN
  SELECT n INTO total FROM mt_check_counter;
  RAISE NOTICE 'TOUS LES CAS PASSENT (% vérifications)', total;
END $$;

ROLLBACK;
