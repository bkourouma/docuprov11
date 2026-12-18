# i18n de l'API (fr, en, es, ar)

Le français est la langue source : **la clé d'une traduction est le texte français exact**, et c'est
aussi le repli quand une traduction manque. Même logique et même format `{nom}` que
`apps/web/app/i18n/`.

## Langue de la requête

`I18nModule` (global) lit l'en-tête `Accept-Language` de chaque requête (`fr`, `en`, `es`, `ar`, repli
français) et la garde dans un `AsyncLocalStorage`. Le web envoie cet en-tête depuis le cookie
`docupro-locale`. Le filtre global d'exceptions traduit lui-même le `message` des erreurs HTTP dont la
chaîne est une clé du dictionnaire : pour un message statique, il suffit d'ajouter la clé.

## Utiliser les fonctions

```ts
import { t, tn, tFor, tnFor } from '../../i18n';

// Dans une requête (contrôleur, service appelé par une requête) : langue de l'appelant.
throw new NotFoundException(t('Document introuvable'));
t('Le dossier {nom} est archivé', { nom });
tn('{count} documents', n);              // pluriel ; {count} est fourni d'office

// Hors requête (worker BullMQ, e-mail, notification, tâche planifiée) : langue EXPLICITE.
const locale = await userLocale.localeOfUser(userId);   // UserLocaleService, repli fr
tFor(locale, 'Votre export est prêt');
tnFor(locale, '{count} documents', n);
```

- `t` / `tn` utilisent la langue de la requête en cours. **Hors requête elles rendent le français** :
  ne les utilisez pas dans un worker, utilisez `tFor` / `tnFor`.
- Un message avec variable (`{nom}`) n'est pas reconnu par le filtre une fois interpolé : appelez
  `t('… {nom}', { nom })` à la source plutôt que de compter sur le filtre.
- Ne traduisez pas ce qui sert de code (`errorCode`, noms de champ, clés techniques) ni les noms de
  langue.

## Ajouter une clé

1. Choisissez la zone (un fichier par zone dans `messages/`, pour éviter les conflits de fusion :
   `common`, `workflows`, `connectors`, `assistant`, `ai`, `governance`, `courriers`, `documents`,
   `spaces`, `collab`, `referentials`, `archives`, `auth`, `mailer`, `exports`, `notifications`).
2. Ajoutez l'entrée, clé = texte français exact (apostrophes typographiques comprises) :

```ts
'Document introuvable': {
  en: 'Document not found',
  es: 'Documento no encontrado',
  ar: 'الوثيقة غير موجودة',
},
```

3. Mêmes variables `{x}` dans chaque langue que dans la clé ; pas de traduction vide.
4. Un texte déjà présent dans une autre zone (ou dans le web) doit garder la **même** traduction.
   Glossaire : Document ar = وثيقة, Bénéficiaire = Beneficiary / Beneficiario / المستفيد, Courrier =
   Mail / Correspondencia / المراسلة. Pour tout mot existant, reprenez `apps/web/app/i18n/messages/`.

### Pluriels

La clé est la forme française « autre » ; `fr.one` donne le singulier français (sans lui, le français
rend toujours la clé). L'arabe fournit les six formes :

```ts
'{count} documents': {
  fr: { one: 'Un document', other: '{count} documents' },
  en: { one: '{count} document', other: '{count} documents' },
  es: { one: '{count} documento', other: '{count} documentos' },
  ar: { zero: 'لا وثائق', one: 'وثيقة', two: 'وثيقتان', few: '{count} وثائق', many: '{count} وثيقة', other: '{count} وثيقة' },
},
```

## Tests

`pnpm --filter @archivage/api test -- src/i18n` : le test de complétude (`messages/messages.spec.ts`)
vérifie en/es/ar non vides, mêmes variables, pluriels complets et traduction identique d'une même clé
dans toutes les zones.

## Langue d'un utilisateur

`app_user.locale` (défaut `fr`), lue/écrite par `GET /auth/profile`, `GET /auth/me` et
`PATCH /auth/profile/locale`. `UserLocaleService.localeOfUser(id | utilisateur)` (injectable, global)
rend la langue pour les e-mails et notifications.
