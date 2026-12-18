-- ============================================================================
-- Couche analytique — objets SQL bruts ADDITIFS (lecture seule).
-- Idempotent : ré-exécutable sans effet de bord. Aucune table métier modifiée.
-- Appliquer après `prisma db push` :
--   prisma db execute --file prisma/sql/analytics.sql --schema prisma
-- Convention de nommage du repo : index uniques partiels ux_*, CHECK ck_*, index ix_*.
--
-- SOCLE MULTI-TENANT (2026-12-18) : ce fichier décrit l'état COURANT. Les unicités, les lignes par
-- défaut et les garde-fous qui comparent des lignes entre elles sont désormais propres à chaque
-- tenant ; la migration 20261218120000_multi_tenant a fait la conversion d'une base existante (ce
-- fichier n'était repris par aucune migration). À exécuter APRÈS prisma/sql/platform.sql.
-- ============================================================================

-- 1) Index additifs sur tables existantes (perf des dashboards à l'échelle).
--    document.created_at = ligne de temps « débit » (≠ document_date déjà indexé).
CREATE INDEX IF NOT EXISTS "ix_document_created_at" ON "document" ("created_at");
--    document.created_by = productivité par acteur.
CREATE INDEX IF NOT EXISTS "ix_document_created_by" ON "document" ("created_by");
--    Anomalies de complétude : index partiels (ne portent que sur les lignes en défaut).
CREATE INDEX IF NOT EXISTS "ix_document_missing_type" ON "document" ("document_id") WHERE "document_type_id" IS NULL;
CREATE INDEX IF NOT EXISTS "ix_document_missing_dossier" ON "document" ("document_id") WHERE "dossier_id" IS NULL;
CREATE INDEX IF NOT EXISTS "ix_document_missing_date" ON "document" ("document_id") WHERE "document_date" IS NULL;

-- 2) CHECK d'intégrité sur la table de cibles (pattern ck_* du repo).
DO $$ BEGIN
  ALTER TABLE "analytics_target" ADD CONSTRAINT "ck_target_scope" CHECK ("scope" IN ('global','programme','type'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "analytics_target" ADD CONSTRAINT "ck_target_metric" CHECK ("metric" IN ('documents','pages'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "analytics_target" ADD CONSTRAINT "ck_target_period_kind" CHECK ("period_kind" IN ('month','quarter','year'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "analytics_target" ADD CONSTRAINT "ck_target_value_positive" CHECK ("target_value" >= 0);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 3) Unicité du périmètre GLOBAL d'un tenant (scope_ref_id NULL non couvert par l'unique composite).
CREATE UNIQUE INDEX IF NOT EXISTS "ux_target_global_period"
  ON "analytics_target" ("tenant_id", "period_kind", "period_start", "metric")
  WHERE "scope" = 'global';

-- 4) Cible globale par défaut (mois courant) — pour chaque tenant qui n'a encore aucune cible.
INSERT INTO "analytics_target" ("tenant_id","scope","scope_ref_id","period_kind","period_start","metric","target_value","note")
SELECT t."tenant_id", 'global', NULL, 'month', date_trunc('month', now())::date, 'documents', 500,
       'Cible mensuelle par défaut (modifiable dans Admin › Objectifs)'
  FROM "tenant" t
 WHERE NOT EXISTS (SELECT 1 FROM "analytics_target" a WHERE a."tenant_id" = t."tenant_id");
