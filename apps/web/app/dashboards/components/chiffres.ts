/**
 * Alternative textuelle des graphiques du tableau de bord : description lue par les lecteurs
 * d'écran, valeur écrite dans la légende et lignes du tableau « Voir les chiffres ».
 *
 * Logique pure (aucun import de React ni d'Ant Design) pour rester testable seule. Les formats sont
 * ceux du français : espace fine entre milliers, virgule décimale, date JJ/MM/AAAA.
 */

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

const nf0 = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
const nfPct = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });

/** Entier lisible : « 12 345 » (espace fine insécable de fr-FR). */
export function entier(n: number | null | undefined): string {
  return nf0.format(Math.round(n ?? 0));
}

/** « 2026-11-03 » devient « 03/11/2026 ». Toute autre entrée est rendue telle quelle. */
export function dateFr(iso: string | null | undefined): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return iso ?? '';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

/** Texte d'une entrée de légende : « Contrat — 128 ». */
export function libelleLegende(name: string, value: number): string {
  return `${name} — ${entier(value)}`;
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
export function partEnPourcent(value: number, total: number): string {
  if (!(total > 0)) return '0 %';
  return `${nfPct.format((value / total) * 100)} %`;
}

export function totalDesParts(data: PartCategorie[]): number {
  return data.reduce((s, d) => s + (Number.isFinite(d.value) ? d.value : 0), 0);
}

/**
 * Phrase décrivant une répartition : « Par type de document : Contrat 128, Facture 40 et 3 autres
 * (total 200). ». Aucun chiffre n'est donné par la seule couleur.
 */
export function decrireRepartition(titre: string, data: PartCategorie[]): string {
  if (data.length === 0) return `${titre} : aucune donnée.`;
  const nommees = data.slice(0, MAX_DESCRIPTION).map((d) => `${d.name} ${entier(d.value)}`);
  const reste = data.length - nommees.length;
  const liste =
    reste > 0
      ? `${nommees.join(', ')} et ${reste} ${reste > 1 ? 'autres' : 'autre'}`
      : nommees.length > 1
        ? `${nommees.slice(0, -1).join(', ')} et ${nommees[nommees.length - 1]}`
        : nommees[0];
  return `${titre} : ${liste} (total ${entier(totalDesParts(data))}).`;
}

/** Phrase décrivant la courbe cumulée : point de départ, point d'arrivée et variation. */
export function decrireCroissance(titre: string, points: PointCumul[]): string {
  const premier = points[0];
  const dernier = points[points.length - 1];
  if (!premier || !dernier) return `${titre} : aucune donnée.`;
  const gain = dernier.cumulative - premier.cumulative;
  if (points.length === 1) {
    return `${titre} : ${entier(dernier.cumulative)} au ${dateFr(dernier.bucket)}.`;
  }
  return (
    `${titre} : de ${entier(premier.cumulative)} au ${dateFr(premier.bucket)} ` +
    `à ${entier(dernier.cumulative)} au ${dateFr(dernier.bucket)}, ` +
    `soit ${gain >= 0 ? '+' : '−'}${entier(Math.abs(gain))}.`
  );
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

/** Tableau d'une répartition : catégorie, valeur, part du total. */
export function tableauRepartition(
  data: PartCategorie[],
  entetes: { categorie: string; valeur: string } = { categorie: 'Catégorie', valeur: 'Documents' },
): TableauChiffres {
  const total = totalDesParts(data);
  return {
    entetes: [entetes.categorie, entetes.valeur, 'Part'],
    lignes: data.map((d, i) => ({
      cle: `${i}-${d.name}`,
      cellules: [d.name, entier(d.value), partEnPourcent(d.value, total)],
    })),
  };
}

/** Tableau de la croissance : date, production de la période, cumul. */
export function tableauCroissance(points: PointCumul[]): TableauChiffres {
  return {
    entetes: ['Date', 'Ajoutés', 'Cumul'],
    lignes: points.map((p, i) => ({
      cle: `${i}-${p.bucket}`,
      cellules: [dateFr(p.bucket), entier(p.count), entier(p.cumulative)],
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
