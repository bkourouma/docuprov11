-- Rapport du lot d'acquisition (FR-061) : QR rejetés et pages sans QR, au format JSON. Colonne
-- facultative ; ré-exécutable sans effet.
ALTER TABLE "acquisition_batch" ADD COLUMN IF NOT EXISTS "qr_report" JSONB;
