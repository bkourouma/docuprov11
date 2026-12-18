-- Types d'imputation « système » résolus par code stable (et non plus par identifiant figé).
-- Le référentiel reste propre à chaque tenant ; les identifiants SERIAL sont globaux.
ALTER TABLE "mail_inputation_type" ADD COLUMN IF NOT EXISTS "system_code" INTEGER;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'ck_mail_inputation_type_system_code'
  ) THEN
    ALTER TABLE "mail_inputation_type"
      ADD CONSTRAINT "ck_mail_inputation_type_system_code"
      CHECK ("system_code" IS NULL OR "system_code" IN (5, 10, 14, 17));
  END IF;
END
$$;

-- Rattrapage : les types système existants gardent leurs identifiants (clés étrangères inchangées).
UPDATE "mail_inputation_type"
   SET "system_code" = "mail_inputation_type_id"
 WHERE "mail_inputation_type_id" IN (5, 10, 14, 17);

-- Index plein : PostgreSQL autorise plusieurs NULL (types créés par l'administrateur).
CREATE UNIQUE INDEX IF NOT EXISTS "ux_mail_inputation_type_tenant_system_code"
  ON "mail_inputation_type" ("tenant_id", "system_code");
