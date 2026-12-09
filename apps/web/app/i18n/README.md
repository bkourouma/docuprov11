# i18n — convention (fr par défaut, en, es, ar)

**Traduire un fichier** : dans le composant, remplacer chaque texte français visible par
`t('Texte français')` ; ajouter l'entrée dans le fichier de zone `messages/<zone>.ts` :

```ts
import type { Messages } from '../types';
export default {
  'Mon profil': { en: 'My profile', es: 'Mi perfil', ar: 'ملفي الشخصي' },
  'Bonjour {nom}': { en: 'Hello {nom}', es: 'Hola {nom}', ar: 'مرحبًا {nom}' },
} satisfies Messages;
```

La clé EST le texte français (exact, ponctuation comprise). Sans traduction, l'écran affiche le
français. Un lot ne remplit que son (ou ses) fichier(s) de zone ; `messages/index.ts` n'est pas à
modifier.

## API

| Où | Import | Usage |
| --- | --- | --- |
| Composant client | `import { useT } from '<…>/i18n/LocaleProvider'` | `const { t, tn, locale, dir, format } = useT();` |
| Composant serveur, `generateMetadata` | `import { getT } from '<…>/i18n/server'` | `const { t, tn, locale, dir, format } = await getT();` |
| Fichier de logique (sans React) | `import { createTranslator } from '<…>/i18n/translate'` | `createTranslator(locale).t(…)`, ou recevoir `t: TFunction` en paramètre (`import type { TFunction } from '<…>/i18n/types'`) |
| Langue et changement | `import { useLocale } from '<…>/i18n/LocaleProvider'` | `{ locale, dir, setLocale }` |
| Formatage hors hook | `import { formatDate, formatNumber, … } from '<…>/i18n/format'` | `formatDate(locale, value)` |

- `t('Texte {x}', { x })` : interpolation `{x}`.
- `tn(n, 'Un document', '{count} documents')` : pluriel ; `{count}` est fourni d'office. Pour
  traduire, la clé du dictionnaire est la forme plurielle française (2e argument) et la valeur peut
  être un objet de formes (`one`, `two`, `few`, `many`, `other` ; `other` obligatoire) :
  `'{count} documents': { en: { one: '{count} document', other: '{count} documents' }, … }`.
- `format.date(v)`, `format.dateTime(v)`, `format.time(v)`, `format.number(v)`, `format.percent(r)`,
  `format.fileSize(octets)` : jamais de `toLocaleString('fr-FR')` ni d'`Intl` codé en dur.
- Les noms de langues (`Français`, `English`, `Español`, `العربية`) ne passent pas par `t()`.

## Règles de traduction

- Ne pas traduire les identifiants et codes techniques (clés d'API, statuts, cotes, noms de champs,
  extensions, raccourcis clavier).
- Garder la ponctuation et la casse de la clé ; adapter seulement ce que la langue impose.
- Variables `{x}` identiques à la clé française (même nom, même nombre) : le test le vérifie.
- Ne jamais concaténer des phrases (`t('Vous avez') + n + t('documents')`) : une phrase = une clé,
  avec variables. L'ordre des mots change d'une langue à l'autre.
- Une même clé française dans deux zones doit avoir la même traduction (le test le vérifie).
- Les traductions `en`, `es`, `ar` sont toutes obligatoires et non vides (`npm test` dans `apps/web`).

## RTL (arabe)

`<html dir="rtl">` est posé par `app/layout.tsx` ; AntD reçoit `direction="rtl"`. Dans le Tailwind
et le CSS, utiliser les propriétés **logiques** à la place des physiques :

| Physique (à éviter) | Logique |
| --- | --- |
| `ml-*` / `mr-*` | `ms-*` / `me-*` |
| `pl-*` / `pr-*` | `ps-*` / `pe-*` |
| `left-*` / `right-*` | `start-*` / `end-*` |
| `text-left` / `text-right` | `text-start` / `text-end` |
| `border-l` / `border-r`, `rounded-l` / `rounded-r` | `border-s` / `border-e`, `rounded-s` / `rounded-e` |
| CSS `margin-left`, `left`, `text-align: left` | `margin-inline-start`, `inset-inline-start`, `text-align: start` |

Icônes directionnelles (flèches, chevrons) : les retourner en RTL (`rtl:-scale-x-100`).

## Langue

Cookie `docupro-locale` (`fr`|`en`|`es`|`ar`, repli `fr`), changé par `LanguageSwitcher` puis
`router.refresh()`. Pas de préfixe d'URL.
