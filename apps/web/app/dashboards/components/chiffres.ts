/**
 * Alternative textuelle des graphiques du tableau de bord : description lue par les lecteurs
 * d'écran, valeur écrite dans la légende et lignes du tableau « Voir les chiffres ».
 *
 * Logique pure (aucun import de React ni d'Ant Design) pour rester testable seule. Les formats sont
 * ceux du français par défaut (espace fine entre milliers, virgule décimale, date JJ/MM/AAAA) ; chaque
 * fonction accepte la langue (`locale`) ou un traducteur (`Lang`) pour les autres langues.
 */
import { DEFAULT_LOCALE, intlTag, type Locale } from '../../i18n/config';
import { formatDate, formatNumber } from '../../i18n/format';
import { createTranslator, type Translator } from '../../i18n/translate';

/** Langue et traduction : un `Translator` complet convient. Par défaut, le français. */
export type Lang = Pick<Translator, 't' | 'tn' | 'locale'>;
const FRANCAIS: Lang = createTranslator('fr');

const DATE_NUMERIQUE: Intl.DateTimeFormatOptions = { day: '2-digit', month: '2-digit', year: 'numeric' };

export interface PartCategorie {
  name: string;
  value: number;
}
export interface PointCumul {
  bucket: string;
  count: number;
  cumulative: number;
}

/** Nombre de catégories nommées dans une description avant « et n autres ». */
const MAX_DESCRIPTION = 5;

/** Entier lisible dans la langue : « 12 345 » (espace fine insécable en français). */
export function entier(n: number | null | undefined, locale: Locale = DEFAULT_LOCALE): string {
  return formatNumber(locale, Math.round(n ?? 0), { maximumFractionDigits: 0 });
}

/** « 2026-11-03 » devient « 03/11/2026 » (ordre et chiffres de la langue). Toute autre entrée est rendue telle quelle. */
export function dateFr(iso: string | null | undefined, locale: Locale = DEFAULT_LOCALE): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return iso ?? '';
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  // Date de calendrier lue en local : aucun fuseau ne décale le jour.
  return formatDate(locale, new Date(y!, m! - 1, d!), DATE_NUMERIQUE);
}

/** Marques de sens (LRM, RLM, ALM) qu'`Intl` glisse dans les dates et les nombres en arabe. */
const MARQUES_DE_SENS = /[\u200e\u200f\u061c]/g;

/**
 * Date d'un axe ou d'une infobulle de graphique. Le dessin est en ltr (voir `GraphiqueLisible`) :
 * les marques de sens de l'arabe y feraient permuter jour, mois et année (« 2026/12/03 » brouillé).
 * À n'employer que là ; le texte HTML de la page garde `dateFr`.
 */
export function dateGraphique(iso: string | null | undefined, locale: Locale = DEFAULT_LOCALE): string {
  return dateFr(iso, locale).replace(MARQUES_DE_SENS, '');
}

/** Nombre d'un axe ou d'une infobulle de graphique, sans marque de sens (même raison). */
export function entierGraphique(n: number | null | undefined, locale: Locale = DEFAULT_LOCALE): string {
  return entier(n, locale).replace(MARQUES_DE_SENS, '');
}

/**
 * Graduations de l'axe des valeurs : des entiers distincts, au pas de 1, 2 ou 5 (× 10ⁿ). Les valeurs
 * sont des comptes ; les graduations décimales de la bibliothèque (0 ; 0,2 ; 0,4…) une fois arrondies
 * se lisaient « 0, 0, 0, 1, 1, 1 ».
 */
export function graduationsEntieres(min: number, max: number, nombre = 5): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [];
  const bas = Math.min(min, max);
  const haut = Math.max(min, max);
  const brut = (haut - bas) / Math.max(1, nombre);
  const puissance = 10 ** Math.floor(Math.log10(Math.max(1, brut)));
  const pas = puissance * ([1, 2, 5].find((m) => m * puissance >= brut) ?? 10);
  const graduations: number[] = [];
  for (let v = Math.ceil(bas / pas) * pas; v <= haut; v += pas) graduations.push(v);
  return graduations;
}

/** Texte d'une entrée de légende : « Contrat — 128 ». */
export function libelleLegende(name: string, value: number, locale: Locale = DEFAULT_LOCALE): string {
  return `${name} — ${entier(value, locale)}`;
}

/**
 * Libellé d'axe tronqué proprement par une ellipse (« Ressources humaines — dossiers d… ») pour
 * qu'il ne soit jamais rogné par le bord d'un petit écran. `max` compte les caractères, ellipse
 * comprise ; un libellé qui tient est rendu tel quel.
 */
export function tronquerLibelle(texte: string, max: number): string {
  if (max < 2 || texte.length <= max) return texte;
  return `${texte.slice(0, max - 1).trimEnd()}…`;
}

/** Part d'une valeur dans un total, en pour cent (« 64 % »), ou « 0 % » si le total est nul. */
export function partEnPourcent(value: number, total: number, locale: Locale = DEFAULT_LOCALE): string {
  const part = total > 0 ? (value / total) * 100 : 0;
  // Espace avant « % » en français et en espagnol, collé en anglais et en arabe.
  const espace = locale === 'fr' || locale === 'es' ? ' ' : '';
  return `${formatNumber(locale, part, { maximumFractionDigits: 1 })}${espace}%`;
}

export function totalDesParts(data: PartCategorie[]): number {
  return data.reduce((s, d) => s + (Number.isFinite(d.value) ? d.value : 0), 0);
}

/**
 * Phrase décrivant une répartition : « Par type de document : Contrat 128, Facture 40 et 3 autres
 * (total 200). ». Aucun chiffre n'est donné par la seule couleur.
 */
export function decrireRepartition(titre: string, data: PartCategorie[], lang: Lang = FRANCAIS): string {
  const { t, tn, locale } = lang;
  if (data.length === 0) return t('{title} : aucune donnée.', { title: titre });
  const nommees = data.slice(0, MAX_DESCRIPTION).map((d) => `${d.name} ${entier(d.value, locale)}`);
  const reste = data.length - nommees.length;
  const elements = reste > 0 ? [...nommees, tn(reste, '{count} autre', '{count} autres')] : nommees;
  // Liste « A, B et C » dans la langue (conjonction et séparateurs propres à chacune).
  const liste = new Intl.ListFormat(intlTag(locale), { style: 'long', type: 'conjunction' }).format(elements);
  return t('{title} : {list} (total {total}).', {
    title: titre,
    list: liste,
    total: entier(totalDesParts(data), locale),
  });
}

/** Phrase décrivant la courbe cumulée : point de départ, point d'arrivée et variation. */
export function decrireCroissance(titre: string, points: PointCumul[], lang: Lang = FRANCAIS): string {
  const { t, locale } = lang;
  const premier = points[0];
  const dernier = points[points.length - 1];
  if (!premier || !dernier) return t('{title} : aucune donnée.', { title: titre });
  const gain = dernier.cumulative - premier.cumulative;
  if (points.length === 1) {
    return t('{title} : {value} au {date}.', {
      title: titre,
      value: entier(dernier.cumulative, locale),
      date: dateFr(dernier.bucket, locale),
    });
  }
  return t('{title} : de {from} au {fromDate} à {to} au {toDate}, soit {delta}.', {
    title: titre,
    from: entier(premier.cumulative, locale),
    fromDate: dateFr(premier.bucket, locale),
    to: entier(dernier.cumulative, locale),
    toDate: dateFr(dernier.bucket, locale),
    delta: `${gain >= 0 ? '+' : '−'}${entier(Math.abs(gain), locale)}`,
  });
}

export interface LigneChiffres {
  /** Clé stable de la ligne. */
  cle: string;
  cellules: string[];
}
export interface TableauChiffres {
  entetes: string[];
  lignes: LigneChiffres[];
}

/** Tableau d'une répartition : catégorie, valeur, part du total (en-têtes par défaut : Catégorie, Documents). */
export function tableauRepartition(
  data: PartCategorie[],
  entetes?: { categorie: string; valeur: string },
  lang: Lang = FRANCAIS,
): TableauChiffres {
  const { t, locale } = lang;
  const { categorie, valeur } = entetes ?? { categorie: t('Catégorie'), valeur: t('Documents') };
  const total = totalDesParts(data);
  return {
    entetes: [categorie, valeur, t('Part')],
    lignes: data.map((d, i) => ({
      cle: `${i}-${d.name}`,
      cellules: [d.name, entier(d.value, locale), partEnPourcent(d.value, total, locale)],
    })),
  };
}

/** Tableau de la croissance : date, production de la période, cumul. */
export function tableauCroissance(points: PointCumul[], lang: Lang = FRANCAIS): TableauChiffres {
  const { t, locale } = lang;
  return {
    entetes: [t('Date'), t('Ajoutés'), t('Cumul')],
    lignes: points.map((p, i) => ({
      cle: `${i}-${p.bucket}`,
      cellules: [dateFr(p.bucket, locale), entier(p.count, locale), entier(p.cumulative, locale)],
    })),
  };
}

/** Hauteur minimale d'un graphique : en dessous, il reste lisible et la carte défile. */
export const HAUTEUR_GRAPHIQUE_MIN = 120;

/**
 * Hauteur à donner à un graphique pour qu'il tienne dans la place mesurée de sa carte, une fois
 * déduit ce qui l'accompagne (`reserve` : le lien « Voir les chiffres »). Sans mesure
 * (`disponible` nul ou invalide), la hauteur de repli est rendue telle quelle.
 */
export function hauteurGraphique(
  disponible: number | null | undefined,
  reserve: number,
  repli: number,
): number {
  if (disponible == null || !Number.isFinite(disponible) || disponible <= 0) return repli;
  return Math.max(HAUTEUR_GRAPHIQUE_MIN, Math.floor(disponible - reserve));
}
