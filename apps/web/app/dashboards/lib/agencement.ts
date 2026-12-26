/** Position d'un widget dans la grille (le strict nécessaire pour le déplacer). */
export interface Place {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Nombre de colonnes persistées par le serveur (GRILLE_COLONNES). */
export const COLONNES_AGENCEMENT = 12;

export type SensDeplacement = 'monter' | 'descendre';

/** Ordre de lecture : de haut en bas, puis de gauche à droite (stable à égalité). */
function ordreLecture<T extends Place>(widgets: readonly T[]): T[] {
  return widgets
    .map((w, i) => ({ w, i }))
    .sort((a, b) => a.w.y - b.w.y || a.w.x - b.w.x || a.i - b.i)
    .map((e) => e.w);
}

const chevauche = (a: Place, b: Place): boolean =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** Vrai quand aucun widget ne sort de la grille ni n'en recouvre un autre. */
export function agencementValide(widgets: readonly Place[], colonnes = COLONNES_AGENCEMENT): boolean {
  for (const [i, a] of widgets.entries()) {
    if (a.x < 0 || a.y < 0 || a.x + a.w > colonnes) return false;
    if (widgets.slice(i + 1).some((b) => chevauche(a, b))) return false;
  }
  return true;
}

/**
 * Replace les widgets un à un, dans l'ordre donné, au plus haut possible sans recouvrement
 * (la colonne de départ est conservée, ramenée dans la grille si besoin).
 */
function recompacter<T extends Place>(ordonnes: readonly T[], colonnes: number): Map<string, T> {
  const places: T[] = [];
  const resultat = new Map<string, T>();
  for (const w of ordonnes) {
    const x = Math.max(0, Math.min(w.x, colonnes - w.w));
    let y = 0;
    for (;;) {
      const candidat = { ...w, x, y };
      const gene = places.filter((p) => chevauche(candidat, p));
      if (gene.length === 0) break;
      y = Math.max(...gene.map((p) => p.y + p.h));
    }
    const pose = { ...w, x, y };
    places.push(pose);
    resultat.set(w.id, pose);
  }
  return resultat;
}

/**
 * Échange la place de lecture d'un widget avec son voisin précédent (« monter ») ou suivant
 * (« descendre ») : ils s'échangent leurs positions x/y et gardent chacun leur taille w/h. Si les
 * tailles différentes produisent un recouvrement ou une sortie de grille, les widgets sont
 * replacés au plus haut dans le nouvel ordre de lecture. Le résultat est toujours un agencement
 * valide ; l'ordre du tableau d'entrée est conservé.
 *
 * Sans effet (le même tableau est rendu) pour un identifiant inconnu, pour le premier widget qui
 * « monte » et pour le dernier qui « descend ».
 *
 * @example deplacerWidget([a, b], 'b', 'monter') // b prend la place de a, et inversement
 */
export function deplacerWidget<T extends Place>(
  widgets: readonly T[],
  id: string,
  sens: SensDeplacement,
  colonnes = COLONNES_AGENCEMENT,
): T[] {
  const lecture = ordreLecture(widgets);
  const i = lecture.findIndex((w) => w.id === id);
  if (i < 0) return widgets as T[];
  const j = sens === 'monter' ? i - 1 : i + 1;
  if (j < 0 || j >= lecture.length) return widgets as T[];

  const a = lecture[i];
  const b = lecture[j];
  if (!a || !b) return widgets as T[];
  const echange = new Map<string, T>([
    [a.id, { ...a, x: b.x, y: b.y } as T],
    [b.id, { ...b, x: a.x, y: a.y } as T],
  ]);
  const suivant = widgets.map((w) => echange.get(w.id) ?? w);
  if (agencementValide(suivant, colonnes)) return suivant;

  // Nouvel ordre de lecture : l'échange sans le tassement, puis recompactage.
  const ordre = ordreLecture(suivant);
  const compactes = recompacter(ordre, colonnes);
  return suivant.map((w) => compactes.get(w.id) ?? w);
}

/**
 * Vrai quand deux listes placent les mêmes widgets aux mêmes positions et tailles, quel que soit
 * l'ordre du tableau (sert à savoir si un brouillon diffère de l'agencement enregistré).
 */
export function agencementsIdentiques(a: readonly Place[], b: readonly Place[]): boolean {
  if (a.length !== b.length) return false;
  const parId = new Map(b.map((w) => [w.id, w]));
  return a.every((w) => {
    const autre = parId.get(w.id);
    return !!autre && autre.x === w.x && autre.y === w.y && autre.w === w.w && autre.h === w.h;
  });
}

/**
 * Reporte sur `widgets` les positions et tailles de `placements` (par identifiant), en gardant
 * leurs autres propriétés. Rend le MÊME tableau quand rien ne change : indispensable pour que
 * react-grid-layout et React ne se relancent pas mutuellement en boucle.
 */
export function fusionnerPositions<T extends Place>(
  widgets: readonly T[],
  placements: readonly Place[],
): T[] {
  const parId = new Map(placements.map((p) => [p.id, p]));
  let change = false;
  const suivant = widgets.map((w) => {
    const p = parId.get(w.id);
    if (!p) return w;
    if (p.x === w.x && p.y === w.y && p.w === w.w && p.h === w.h) return w;
    change = true;
    return { ...w, x: p.x, y: p.y, w: p.w, h: p.h };
  });
  return change ? suivant : (widgets as T[]);
}

/** Hauteur (en lignes) livrée pour les chiffres clés, bien au-delà de leur contenu. */
const HAUTEUR_LIVREE_CHIFFRES = 5;

/**
 * En lecture, les chiffres clés prennent la hauteur de leur contenu : leur hauteur livrée laisserait
 * un vide d'une centaine de pixels avant le bloc suivant. Seulement en pleine largeur (aucun voisin
 * sur les mêmes lignes) et sans hauteur agrandie par l'utilisateur ; ce qui est dessous remonte
 * d'autant. L'édition et l'enregistrement gardent la géométrie d'origine.
 */
export function resserrerChiffresCles<T extends Place>(
  widgets: T[],
  colonnes = COLONNES_AGENCEMENT,
): T[] {
  const chiffres = widgets.find((w) => w.id === 'kpis');
  if (!chiffres || chiffres.w < colonnes) return widgets;
  const gain = chiffres.h - 1;
  if (gain <= 0 || chiffres.h > HAUTEUR_LIVREE_CHIFFRES) return widgets;
  const bas = chiffres.y + chiffres.h;
  return widgets.map((w) => {
    if (w === chiffres) return { ...w, h: 1 };
    return w.y >= bas ? { ...w, y: w.y - gain } : w;
  });
}
