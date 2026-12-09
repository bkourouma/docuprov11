-- Langue de l'utilisateur (2026-12-09).
-- Modèle : packages/db/prisma/models/security.prisma (`AppUser.locale`)
--
-- L'API traduit ses messages d'erreur selon l'en-tête de la requête ; les e-mails et notifications,
-- eux, partent hors requête : ils lisent donc la langue enregistrée sur le compte. Français par
-- défaut, comme l'interface : les comptes existants ne changent pas de comportement.

ALTER TABLE "app_user" ADD COLUMN "locale" VARCHAR(5) NOT NULL DEFAULT 'fr';

ALTER TABLE "app_user" ADD CONSTRAINT "ck_app_user_locale" CHECK ("locale" IN ('fr', 'en', 'es', 'ar'));

COMMENT ON COLUMN "app_user"."locale" IS
  'Langue de l''utilisateur : fr, en, es ou ar. Sert aux e-mails et notifications.';
