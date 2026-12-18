import {
  WF_AUTHORING_MARKER_KEY,
  type WfAuthoringExplanation,
  type WfAuthoringToDoItem,
  type WfEdge,
  type WfGraph,
  type WfStep,
} from '@archivage/types';
import { currentLocale, t, tn } from '../../i18n';
import { sanitizeText, replaceAngles, truncateSafe } from '../workflow-agents/injection/untrusted';
import { formatFrenchInteger } from './authoring.assumptions';

// Docu-Flow W5 — explication DÉTERMINISTE d'un graphe en français (texte brut). Aucune IA, aucune E/S, aucun HTML.
// Parcours itératif (largeur pour l'ordre du récit, profondeur pour repérer les retours), protégé contre les
// cycles et borné à 200 étapes.

export const EXPLAIN_MAX_STEPS = 200;
const NAME_MAX = 120;
const TEXT_MAX = 300;
const HINT_MAX = 100;

type Meta = { definitionId: number; versionNumber: number; name: string };

function clean(value: unknown, max: number): string {
  const text = typeof value === 'string' ? value : value === null || value === undefined ? '' : String(value);
  return truncateSafe(replaceAngles(sanitizeText(text)).replace(/\s+/g, ' ').trim(), max);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

const q = (text: string): string => t('« {text} »', { text });

/** Liste séparée par la virgule de la langue courante. */
const joinList = (items: readonly string[]): string => items.join(t(', '));

function stepLabel(step: WfStep): string {
  return q(clean(step.name, NAME_MAX) || step.key);
}

// ---------------------------------------------------------------------------
// Marqueurs « à compléter » (config.authoring.toComplete)
// ---------------------------------------------------------------------------

/** Lit le marqueur posé par les garde-fous ; renvoie `null` si l'étape n'est pas à compléter. */
function readToDo(step: WfStep): WfAuthoringToDoItem | null {
  const marker = isRecord(step.config) ? step.config[WF_AUTHORING_MARKER_KEY] : undefined;
  if (!isRecord(marker)) return null;
  const list = marker.toComplete;
  const entries: unknown[] = Array.isArray(list) ? list : list === undefined ? [] : [list];
  let pending = false;
  let hint: string | null = null;
  for (const e of entries) {
    if (e === 'assignee' || e === true || (isRecord(e) && (e.what === 'assignee' || e.what === undefined))) {
      pending = true;
      if (isRecord(e) && typeof e.hint === 'string') hint = clean(e.hint, HINT_MAX) || null;
    }
  }
  if (!pending) return null;
  if (hint === null && typeof marker.assigneeHint === 'string') hint = clean(marker.assigneeHint, HINT_MAX) || null;
  return { stepKey: step.key, stepName: clean(step.name, NAME_MAX) || step.key, what: 'assignee', hint };
}

// ---------------------------------------------------------------------------
// Conditions en langage clair
// ---------------------------------------------------------------------------

// Noms courants féminins (premier mot du champ, sans accent) : accord de « le/la » et des adjectifs.
const FEMININE_WORDS: ReadonlySet<string> = new Set([
  'date', 'valeur', 'somme', 'duree', 'nature', 'reference', 'categorie', 'priorite', 'urgence', 'quantite',
  'note', 'piece', 'facture', 'decision', 'validation', 'signature', 'echeance', 'adresse', 'devise', 'remise',
  'taxe', 'tva', 'version', 'localisation', 'entite', 'direction', 'unite', 'qualite', 'periode', 'reponse',
  'demande', 'commande', 'situation', 'classe', 'region', 'ville', 'fonction', 'structure', 'longueur', 'distance',
  'confiance', 'conformite', 'taille', 'confidentialite',
]);

function fold(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '');
}

/** Sujet d'une condition (« le montant », « la date »…) et son genre. */
function humanizeField(path: string): { text: string; fem: boolean } {
  const segments = path.split('.').filter((s) => s.length > 0 && s !== 'values' && !/^\d+$/.test(s));
  const last = segments[segments.length - 1] ?? path;
  const words = last
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .toLowerCase()
    .trim();
  const label = clean(words, 60) || t('valeur');
  // Le genre et l'élision du français ne se transposent pas : les autres langues désignent le champ par son nom.
  if (currentLocale() !== 'fr') return { text: t('le champ « {label} »', { label }), fem: false };
  const fem = FEMININE_WORDS.has(fold(label.split(' ')[0] ?? ''));
  const vowel = /^[aeiouyàâéèêîôûh]/i.test(label);
  return { text: vowel ? `l'${label}` : `${fem ? 'la' : 'le'} ${label}`, fem };
}

function formatValue(value: unknown): string {
  if (typeof value === 'number' && Number.isFinite(value)) {
    if (Number.isInteger(value)) return formatFrenchInteger(value);
    const locale = currentLocale();
    return locale === 'fr' || locale === 'es' ? String(value).replace('.', ',') : String(value);
  }
  if (typeof value === 'boolean') return value ? t('oui') : t('non');
  if (typeof value === 'string') return q(clean(value, 60));
  if (Array.isArray(value)) return joinList(value.slice(0, 8).map(formatValue));
  return '…';
}

/** Tournure de l'opérateur ; `e` est ajouté aux adjectifs pour un sujet féminin. */
function opPhrase(op: string, fem: boolean): string | null {
  const e = fem ? 'e' : '';
  // `fem` n'est vrai qu'en français : les formes accordées ne sont alors pas des clés (rendu inchangé).
  switch (op) {
    case 'eq':
      return t('vaut');
    case 'neq':
      return t('ne vaut pas');
    case 'gt':
      return t(`est supérieur${e} à`);
    case 'gte':
      return t(`est supérieur${e} ou égal${e} à`);
    case 'lt':
      return t(`est inférieur${e} à`);
    case 'lte':
      return t(`est inférieur${e} ou égal${e} à`);
    case 'in':
      return t('fait partie de');
    default:
      return null;
  }
}

/** « le montant est supérieur à 5 000 000 », « la validation est refusée »… (sans « si »). */
export function describeCondition(condition: NonNullable<WfEdge['condition']>): string {
  const { field, op, value } = condition;
  const last = field.split('.').pop() ?? '';
  if ((last === 'approved' || last === 'rejected') && (op === 'eq' || op === 'neq') && typeof value === 'boolean') {
    const positive = last === 'approved' ? value : !value;
    const accepted = op === 'eq' ? positive : !positive;
    return accepted ? t('la validation est acceptée') : t('la validation est refusée');
  }
  if (last === 'choice' && (op === 'eq' || op === 'neq')) {
    return op === 'eq'
      ? t('le choix est {value}', { value: formatValue(value) })
      : t("le choix n'est pas {value}", { value: formatValue(value) });
  }
  const { text: subject, fem } = humanizeField(field);
  if (op === 'exists') return fem ? t('{subject} est renseignée', { subject }) : t('{subject} est renseigné', { subject });
  const phrase = opPhrase(op, fem);
  if (!phrase) return t('{subject} répond à une condition', { subject });
  return `${subject} ${phrase} ${formatValue(value)}`;
}

// ---------------------------------------------------------------------------
// Parcours
// ---------------------------------------------------------------------------

interface Walk {
  order: number[];
  backEdges: Set<string>;
  indexByKey: Map<string, number>;
}

function walk(steps: readonly WfStep[], start: string): Walk {
  const indexByKey = new Map<string, number>();
  steps.forEach((s, i) => {
    if (!indexByKey.has(s.key)) indexByKey.set(s.key, i);
  });

  // Ordre du récit : largeur depuis le départ, puis les étapes non atteintes (déclaration).
  const order: number[] = [];
  const seen = new Uint8Array(steps.length);
  const queue: number[] = [];
  const push = (i: number): void => {
    if (!seen[i]) {
      seen[i] = 1;
      queue.push(i);
    }
  };
  const bfs = (from: number): void => {
    push(from);
    for (let head = order.length; head < queue.length; head++) {
      const i = queue[head] as number;
      order.push(i);
      for (const edge of (steps[i] as WfStep).next) {
        const target = indexByKey.get(edge.to);
        if (target !== undefined) push(target);
      }
    }
  };
  const startIndex = indexByKey.get(start);
  if (startIndex !== undefined) bfs(startIndex);
  steps.forEach((_s, i) => {
    if (!seen[i] && indexByKey.get((steps[i] as WfStep).key) === i) bfs(i);
  });

  // Arêtes de retour (vers une étape encore ouverte du chemin courant) : profondeur itérative à trois couleurs.
  const backEdges = new Set<string>();
  const color = new Uint8Array(steps.length); // 0 neuf, 1 ouvert, 2 fermé
  const dfs = (from: number): void => {
    const stack: Array<{ i: number; e: number }> = [{ i: from, e: 0 }];
    color[from] = 1;
    while (stack.length > 0) {
      const top = stack[stack.length - 1] as { i: number; e: number };
      const edges = (steps[top.i] as WfStep).next;
      if (top.e >= edges.length) {
        color[top.i] = 2;
        stack.pop();
        continue;
      }
      const edge = edges[top.e++] as WfEdge;
      const target = indexByKey.get(edge.to);
      if (target === undefined) continue;
      if (color[target] === 1) backEdges.add(`${top.i}->${target}`);
      else if (color[target] === 0) {
        color[target] = 1;
        stack.push({ i: target, e: 0 });
      }
    }
  };
  if (startIndex !== undefined) dfs(startIndex);
  for (const i of order) if (color[i] === 0) dfs(i);

  return { order, backEdges, indexByKey };
}

// ---------------------------------------------------------------------------
// Phrases par étape
// ---------------------------------------------------------------------------

const TOOL_LABELS: Record<string, string> = {
  rechercher_documents: 'recherche de documents',
  lire_document: "lecture d'un document",
  lire_courrier: "lecture d'un courrier",
  proposer_imputation: "proposition d'imputation",
  proposer_reponse: 'proposition de réponse',
};

function toolsText(tools: readonly string[]): string {
  if (tools.length === 0) return t('sans outil');
  const labels = joinList(
    tools.slice(0, 10).map((tool) => {
      const known = TOOL_LABELS[tool];
      return known ? t(known) : clean(tool, 60);
    }),
  );
  return tools.length > 1 ? t('avec les outils {tools}', { tools: labels }) : t("avec l'outil {tools}", { tools: labels });
}

function formatDelay(hours: number): string {
  if (hours >= 24 && hours % 24 === 0) return tn('{count} jours ({hours} heures)', hours / 24, { hours });
  return tn('{count} heures', hours);
}

function assigneeText(step: WfStep, todo: WfAuthoringToDoItem | null): string | null {
  if (todo) {
    return todo.hint ? t('{hint} (à désigner)', { hint: q(todo.hint) }) : t('un responsable (à désigner)');
  }
  switch (step.assignee?.kind) {
    case 'initiator':
      return t('le lanceur du workflow');
    case 'subject_owner':
      return t("le responsable de l'objet concerné");
    case 'user':
      return t('un utilisateur désigné');
    case 'group':
      return t('un groupe désigné');
    case 'role':
      return t('un rôle désigné');
    default:
      return null;
  }
}

function listKeys(value: unknown, max = 8): string {
  if (!Array.isArray(value)) return '';
  const names: string[] = [];
  for (const item of value) {
    const key = isRecord(item) ? item.key : item;
    if (typeof key === 'string') names.push(clean(key.replace(/[_-]+/g, ' '), 40));
    if (names.length >= max) break;
  }
  return joinList(names.filter((n) => n.length > 0));
}

function mainSentence(step: WfStep, todo: WfAuthoringToDoItem | null): string {
  const label = stepLabel(step);
  const who = assigneeText(step, todo);
  const config = isRecord(step.config) ? step.config : {};
  switch (step.type) {
    case 'formulaire': {
      const fields = listKeys(config.fields);
      return fields
        ? t("À l'étape {label}, l'agent saisit les informations demandées ({fields}).", { label, fields })
        : t("À l'étape {label}, l'agent saisit les informations demandées.", { label });
    }
    case 'generation':
      return who
        ? t("À l'étape {label}, un texte est rédigé par {who} ; toute suggestion reste à relire.", { label, who })
        : t("À l'étape {label}, un texte est rédigé ; toute suggestion reste à relire.", { label });
    case 'checklist': {
      const items = listKeys(config.items);
      return items
        ? t("À l'étape {label}, l'agent coche la liste de contrôle ({items}).", { label, items })
        : t("À l'étape {label}, l'agent coche la liste de contrôle.", { label });
    }
    case 'affectation':
      return t("À l'étape {label}, {who} désigne la personne qui traitera la suite.", {
        label,
        who: who ?? t('un responsable'),
      });
    case 'validation':
      return who
        ? t('Validation {label} par {who} : la demande est acceptée ou refusée.', { label, who })
        : t('Validation {label} : la demande est acceptée ou refusée.', { label });
    case 'decision':
      if (config.manual !== true) {
        return t("Décision automatique {label} : le chemin est choisi d'après les données du dossier.", { label });
      }
      return who
        ? t('Décision manuelle {label} : {who} choisit le chemin à suivre.', { label, who })
        : t('Décision manuelle {label} : un responsable choisit le chemin à suivre.', { label });
    case 'agent': {
      const agent = step.agent;
      const objective = clean(agent?.objective ?? '', TEXT_MAX).replace(/[.\s]+$/, '');
      const tools = toolsText(agent?.tools ?? []);
      const lead = t("À l'étape {label}, l'agent IA a pour objectif : {objective}, {tools}", {
        label,
        objective: q(objective || t('non précisé')),
        tools,
      });
      switch (agent?.autonomy) {
        case 'agit_avec_validation':
          return t("{lead} ; il prépare l'action, mais un humain la valide avant son application.", { lead });
        case 'autonome':
          return t('{lead} ; il agit seul (niveau autonome, réservé aux workflows à faible risque).', { lead });
        default:
          return t('{lead} ; il ne fait que SUGGÉRER, un humain valide.', { lead });
      }
    }
    default:
      return t("À l'étape {label}, une tâche est réalisée.", { label });
  }
}

function delaySentences(step: WfStep): string[] {
  const out: string[] = [];
  if (step.dueInHours !== undefined) out.push(t('Délai prévu : {delay}.', { delay: formatDelay(step.dueInHours) }));
  if (step.reminderAfterHours !== undefined) {
    out.push(t('Un rappel est envoyé après {delay}.', { delay: formatDelay(step.reminderAfterHours) }));
  }
  const esc = isRecord(step.config) ? step.config.escalation : undefined;
  if (isRecord(esc)) {
    const h = esc.dueInHours;
    out.push(
      typeof h === 'number' && Number.isFinite(h) && h > 0
        ? t(
            'En cas de dépassement, la tâche est escaladée vers un autre responsable avec un nouveau délai de {delay}.',
            { delay: formatDelay(Math.floor(h)) },
          )
        : t('En cas de dépassement, la tâche est escaladée vers un autre responsable.'),
    );
  }
  return out;
}

function branchSentences(
  steps: readonly WfStep[],
  index: number,
  w: Walk,
  nameOf: (key: string) => string,
): string[] {
  const step = steps[index] as WfStep;
  const edges = step.next;
  if (edges.length === 0) return [t('Le workflow se termine ici.')];
  const targetText = (edge: WfEdge): string => {
    const target = w.indexByKey.get(edge.to);
    const name = nameOf(edge.to);
    return target !== undefined && w.backEdges.has(`${index}->${target}`)
      ? t('retour à {name} (boucle de correction)', { name })
      : t('on passe à {name}', { name });
  };
  if (edges.length === 1) {
    const edge = edges[0] as WfEdge;
    const target = w.indexByKey.get(edge.to);
    const back = target !== undefined && w.backEdges.has(`${index}->${target}`);
    if (edge.condition) {
      return [t('Si {condition}, {target}.', { condition: describeCondition(edge.condition), target: targetText(edge) })];
    }
    return [
      back
        ? t('Ensuite, retour à {name} (boucle de correction).', { name: nameOf(edge.to) })
        : t('Ensuite : {name}.', { name: nameOf(edge.to) }),
    ];
  }
  const out: string[] = [];
  const conditioned = edges.filter((e) => e.condition !== undefined && e.isDefault !== true);
  const manual = step.type === 'decision' && isRecord(step.config) && step.config.manual === true;
  for (const edge of edges) {
    const label = edge.label ? clean(edge.label, 80) : '';
    if (edge.condition && edge.isDefault !== true) {
      out.push(t('Si {condition}, {target}.', { condition: describeCondition(edge.condition), target: targetText(edge) }));
    } else if (conditioned.length > 0) {
      out.push(t('Sinon, {target}.', { target: targetText(edge) }));
    } else {
      out.push(
        label
          ? t('Choix {label} : {target}.', { label: q(label), target: targetText(edge) })
          : t('Autre cas : {target}.', { target: targetText(edge) }),
      );
    }
  }
  if (manual) {
    const labels = edges.map((e) => (e.label ? q(clean(e.label, 80)) : '')).filter((l) => l.length > 0);
    if (labels.length > 0) out.unshift(t('Choix possibles : {labels}.', { labels: joinList(labels) }));
  }
  return out;
}

// ---------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------

/** Explique un graphe en français : résumé, une phrase par étape, éléments à compléter. */
export function explainGraph(graph: WfGraph, meta: Meta): WfAuthoringExplanation {
  const steps = (Array.isArray(graph?.steps) ? graph.steps : []).slice(0, EXPLAIN_MAX_STEPS);
  const title = clean(meta.name, NAME_MAX) || t('Sans titre');
  if (steps.length === 0) {
    return {
      definitionId: meta.definitionId,
      versionNumber: meta.versionNumber,
      summary: t('Workflow {title} (version {version}). Ce workflow ne contient aucune étape.', {
        title: q(title),
        version: meta.versionNumber,
      }),
      steps: [],
      toComplete: [],
    };
  }

  const w = walk(steps, graph.start);
  const nameByKey = new Map<string, string>();
  for (const s of steps) if (!nameByKey.has(s.key)) nameByKey.set(s.key, stepLabel(s));
  const nameOf = (key: string): string => nameByKey.get(key) ?? q(clean(key, 60));

  const toComplete: WfAuthoringToDoItem[] = [];
  const explained: WfAuthoringExplanation['steps'] = [];
  for (const i of w.order) {
    const step = steps[i] as WfStep;
    const todo = readToDo(step);
    if (todo) toComplete.push(todo);
    const parts = [mainSentence(step, todo), ...delaySentences(step), ...branchSentences(steps, i, w, nameOf)];
    explained.push({ key: step.key, name: clean(step.name, NAME_MAX) || step.key, text: parts.join(' ') });
  }

  // Ouverture.
  const first = steps[w.indexByKey.get(graph.start) ?? (w.order[0] as number)] as WfStep;
  const firstTargets = first.next.map((e) => nameOf(e.to));
  const firstLabel = stepLabel(first);
  let opening: string;
  if (firstTargets.length === 1) opening = t('Ce workflow démarre par {first}, puis {next}.', { first: firstLabel, next: firstTargets[0] as string });
  else if (firstTargets.length > 1) opening = t('Ce workflow démarre par {first}, puis se poursuit selon les cas.', { first: firstLabel });
  else opening = t('Ce workflow démarre par {first} et se termine aussitôt.', { first: firstLabel });

  const agentCount = steps.filter((s) => s.type === 'agent').length;
  const decisionCount = steps.filter((s) => s.next.length > 1).length;
  const base = tn('Il comporte {count} étapes', steps.length);
  const details: string[] = [];
  if (agentCount > 0) details.push(tn('dont {count} confiées à un agent IA', agentCount));
  if (decisionCount > 0) details.push(tn('{count} points de branchement', decisionCount));
  if (w.backEdges.size > 0) details.push(t('une boucle de correction'));
  const factsText =
    details.length > 0 ? t('{base} ({details}).', { base, details: joinList(details) }) : t('{base}.', { base });

  const lines: string[] = [
    t('Workflow {title} (version {version}).', { title: q(title), version: meta.versionNumber }),
    opening,
    factsText,
    ...explained.map((s, n) => t('{index}. {name} : {text}', { index: n + 1, name: q(s.name), text: s.text })),
  ];
  if (toComplete.length > 0) {
    const what = toComplete
      .map((item) =>
        item.hint
          ? t('affectation de {step} ({hint})', { step: q(item.stepName), hint: q(item.hint) })
          : t('affectation de {step}', { step: q(item.stepName) }),
      )
      .join(t(' ; '));
    lines.push(
      tn('Attention : {count} éléments restent à compléter avant la publication : {what}.', toComplete.length, { what }),
    );
  }

  return {
    definitionId: meta.definitionId,
    versionNumber: meta.versionNumber,
    summary: lines.join('\n'),
    steps: explained,
    toComplete,
  };
}
