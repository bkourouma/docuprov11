/**
 * Contrôles visuels communs à tous les lots :
 * - `watchPage(page)` : relève en continu erreurs console, exceptions et réponses 4xx/5xx de /api ;
 * - `inspecterEcran(page, nom)` : capture pleine page et bilan de l'écran affiché ;
 * - `auditerAccessibilite(page)` : règles WCAG 2.1 A et AA d'axe-core.
 *
 * Les pages des fixtures (`page`, `openPage`) sont surveillées dès leur création : ce qui se produit
 * pendant le chargement est donc relevé.
 */
import fs from 'node:fs';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { CAPTURES_DIR } from './env';

/* ------------------------------------------------------------------ surveillance ------------ */

/**
 * Erreurs console tolérées, chacune avec sa raison. Toute autre est une anomalie : la corriger, ou la
 * justifier ici.
 */
const IGNORED_CONSOLE: Array<{ pattern: RegExp; reason: string }> = [
  {
    pattern: /^Failed to load resource: the server responded with a status of \d+/,
    reason: 'doublon du navigateur : les réponses en erreur sont relevées par l’écoute du réseau',
  },
];

export interface PageProblems {
  /** Réponses >= 400 de /api, et 5xx de toute autre ressource : `409 POST /api/…`. */
  httpErrors: string[];
  /** Exceptions non rattrapées. */
  pageErrors: string[];
  consoleErrors: string[];
}

const watched = new WeakMap<Page, PageProblems>();

/** Commence (ou retrouve) la surveillance d'une page. Le relevé renvoyé se remplit au fil de l'eau. */
export function watchPage(page: Page): PageProblems {
  const existing = watched.get(page);
  if (existing) return existing;
  const problems: PageProblems = { httpErrors: [], pageErrors: [], consoleErrors: [] };
  watched.set(page, problems);
  page.on('response', (res) => {
    const url = new URL(res.url());
    const status = res.status();
    if (status >= 500 || (status >= 400 && url.pathname.startsWith('/api/'))) {
      problems.httpErrors.push(`${status} ${res.request().method()} ${url.pathname}`);
    }
  });
  page.on('pageerror', (err) => problems.pageErrors.push(err.stack ?? err.message));
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text();
    if (IGNORED_CONSOLE.some((i) => i.pattern.test(text))) return;
    problems.consoleErrors.push(`${text} (${msg.location().url})`);
  });
  return problems;
}

/** Relevé depuis le dernier appel, puis remise à zéro. */
function drain(page: Page): PageProblems {
  const p = watchPage(page);
  return {
    httpErrors: p.httpErrors.splice(0),
    pageErrors: p.pageErrors.splice(0),
    consoleErrors: p.consoleErrors.splice(0),
  };
}

/* -------------------------------------------------------------------- inspection ------------ */

export interface ScreenReport extends PageProblems {
  nom: string;
  url: string;
  /** Langue de la page (`<html lang>`). */
  langue: string;
  /** Capture PNG pleine page. */
  capture: string;
  /** La page défile horizontalement : largeur en trop (px) et éléments en cause. */
  debordement: { exces: number; elements: string[] } | null;
  /** Clés techniques (`mail.arrived`, `COMMON_TITLE`) et variables non remplacées (`{nom}`) visibles. */
  clesBrutes: string[];
  /**
   * Hors français : textes affichés en français alors que le dictionnaire a leur traduction. À relire
   * à l'oeil : une DONNÉE (« Facture », « Contrat ») peut porter le même texte qu'une clé.
   */
  textesNonTraduits: string[];
  /** Tout ce qui précède, sauf `textesNonTraduits`, en une liste lisible. Vide : rien à signaler. */
  problemes: string[];
}

export interface InspectOptions {
  /**
   * `true` (défaut) : l'écran doit être sans problème (assertion souple : le test continue et échoue
   * à la fin). `false` : simple relevé, à vérifier soi-même.
   */
  verifier?: boolean;
  /** Problèmes attendus par le test (ex. `/^403 GET \/api\/admin/`). */
  ignorer?: RegExp[];
}

/** Attend un écran stable : réseau calme (borné), indicateurs de chargement partis, polices prêtes. */
async function settle(page: Page): Promise<void> {
  // Borné : une page qui interroge l'API en continu n'atteint jamais « networkidle ».
  await page.waitForLoadState('networkidle', { timeout: 10_000 }).catch(() => undefined);
  await page
    .waitForFunction(
      () =>
        ![...document.querySelectorAll('.ant-spin-spinning, .ant-skeleton-active')].some(
          (e) => (e as HTMLElement).offsetParent !== null,
        ),
      undefined,
      { timeout: 10_000 },
    )
    .catch(() => undefined);
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
}

interface DomFindings {
  langue: string;
  debordement: ScreenReport['debordement'];
  textes: string[];
}

/** Exécuté dans la page : largeur en trop et textes visibles. */
function readDom(): DomFindings {
  const root = document.documentElement;
  const width = root.clientWidth;
  const describe = (el: Element) => {
    const cls =
      typeof el.className === 'string'
        ? el.className.trim().split(/\s+/).slice(0, 3).join('.')
        : '';
    const text = (el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 40);
    return `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}${cls ? `.${cls}` : ''}${text ? ` « ${text} »` : ''}`;
  };
  const clipped = (el: Element) => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      if (getComputedStyle(p).overflowX !== 'visible') return true;
    }
    return false;
  };
  let debordement: DomFindings['debordement'] = null;
  const exces = root.scrollWidth - width;
  if (exces > 1) {
    const out = [...document.body.querySelectorAll('*')].filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && (r.right > width + 1 || r.left < -1) && !clipped(el);
    });
    // Les plus profonds seulement : leurs parents débordent par conséquence.
    const deepest = out.filter((el) => !out.some((o) => o !== el && el.contains(o)));
    debordement = { exces, elements: deepest.slice(0, 10).map(describe) };
  }
  const textes = new Set<string>();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const el = node.parentElement;
    const text = (node.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (!el || !text || el.closest('script, style, noscript, code, pre, [contenteditable="true"]'))
      continue;
    if (el.getClientRects().length > 0) textes.add(text);
  }
  for (const el of document.querySelectorAll('[aria-label], [placeholder], [title]')) {
    if (el.getClientRects().length === 0) continue;
    for (const name of ['aria-label', 'placeholder', 'title']) {
      const value = el.getAttribute(name)?.trim();
      if (value) textes.add(value);
    }
  }
  return { langue: root.lang, debordement, textes: [...textes] };
}

/** Extensions et suffixes qui font d'un « a.b » un nom de fichier ou d'hôte, pas une clé. */
const NOT_A_KEY =
  /\.(pdf|docx?|xlsx?|pptx?|csv|txt|png|jpe?g|tiff?|zip|json|html?|md|eml|com|org|net|fr|test|local|archives)$/i;

/** Clés techniques et variables non remplacées parmi des textes affichés. */
export function rawKeysIn(texts: string[]): string[] {
  return texts.filter(
    (t) =>
      /\{[A-Za-z_]\w*\}/.test(t) ||
      (/^[a-z][A-Za-z0-9_-]*(\.[A-Za-z0-9_-]+)+$/.test(t) && !NOT_A_KEY.test(t)) ||
      /^[A-Z][A-Z0-9]*(_[A-Z0-9]+)+$/.test(t),
  );
}

type Dictionary = Record<string, Record<string, unknown>>;

/** Textes français affichés alors que le dictionnaire du web en a une traduction différente. */
async function untranslatedIn(texts: string[], locale: string): Promise<string[]> {
  if (!['en', 'es', 'ar'].includes(locale)) return [];
  const { messages } = (await import('../../web/app/i18n/messages')) as unknown as {
    messages: Dictionary;
  };
  return texts.filter((t) => {
    if (!Object.prototype.hasOwnProperty.call(messages, t)) return false;
    const translation = messages[t]?.[locale];
    return typeof translation === 'string' && translation.trim() !== '' && translation !== t;
  });
}

const slug = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^A-Za-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');

/**
 * Inspecte l'écran affiché : capture pleine page (`<nom>.png` dans E2E_CAPTURES_DIR, défaut
 * `test-results/_captures`, et jointe au rapport), erreurs console, exceptions, réponses 4xx/5xx de
 * /api depuis l'inspection précédente, débordement horizontal, clés brutes.
 */
export async function inspecterEcran(
  page: Page,
  nom: string,
  options: InspectOptions = {},
): Promise<ScreenReport> {
  await settle(page);
  const dom = await page.evaluate(readDom);
  const capture = path.join(CAPTURES_DIR, `${slug(nom)}.png`);
  fs.mkdirSync(path.dirname(capture), { recursive: true });
  await page.screenshot({ path: capture, fullPage: true, animations: 'disabled' });
  await test.info().attach(nom, { path: capture, contentType: 'image/png' });

  const events = drain(page);
  const clesBrutes = rawKeysIn(dom.textes);
  const kept = (p: string) => !(options.ignorer ?? []).some((r) => r.test(p));
  const problemes = [
    ...events.httpErrors.filter(kept).map((e) => `réponse en erreur : ${e}`),
    ...events.pageErrors.filter(kept).map((e) => `exception : ${e}`),
    ...events.consoleErrors.filter(kept).map((e) => `erreur console : ${e}`),
    ...(dom.debordement
      ? [
          `débordement horizontal de ${dom.debordement.exces} px : ${dom.debordement.elements.join(' ; ') || 'élément non identifié'}`,
        ].filter(kept)
      : []),
    ...clesBrutes.filter(kept).map((k) => `clé brute affichée : ${k}`),
  ];
  const report: ScreenReport = {
    nom,
    url: page.url(),
    langue: dom.langue,
    capture,
    ...events,
    debordement: dom.debordement,
    clesBrutes,
    textesNonTraduits: await untranslatedIn(dom.textes, dom.langue.slice(0, 2)),
    problemes,
  };
  if (options.verifier !== false) expect.soft(problemes, `écran « ${nom} »`).toEqual([]);
  return report;
}

/* ----------------------------------------------------------------- accessibilité ------------ */

export type A11yImpact = 'minor' | 'moderate' | 'serious' | 'critical';
const IMPACTS: A11yImpact[] = ['minor', 'moderate', 'serious', 'critical'];

export interface A11yViolation {
  regle: string;
  impact: A11yImpact;
  description: string;
  aide: string;
  /** Sélecteurs CSS des éléments en cause (20 au plus). */
  elements: string[];
}

export interface A11yOptions {
  /** Gravité minimale relevée (défaut : `serious`). */
  seuil?: A11yImpact;
  /** N'analyser que cette zone (sélecteur CSS). */
  dans?: string;
  /** Zones exclues (sélecteurs CSS). */
  exclure?: string[];
  /** Règles désactivées (ex. `color-contrast`), à justifier dans le test. */
  sansRegles?: string[];
}

/** Violations WCAG 2.1 A et AA de l'écran affiché. Rien n'est vérifié : `expect(…).toEqual([])`. */
export async function auditerAccessibilite(
  page: Page,
  options: A11yOptions = {},
): Promise<A11yViolation[]> {
  await settle(page);
  let builder = new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']);
  if (options.dans) builder = builder.include(options.dans);
  for (const zone of options.exclure ?? []) builder = builder.exclude(zone);
  if (options.sansRegles?.length) builder = builder.disableRules(options.sansRegles);
  const { violations } = await builder.analyze();
  const min = IMPACTS.indexOf(options.seuil ?? 'serious');
  return violations
    .map((v) => ({
      regle: v.id,
      impact: (v.impact ?? 'minor') as A11yImpact,
      description: v.help,
      aide: v.helpUrl,
      elements: v.nodes.slice(0, 20).map((n) => n.target.flat().join(' ')),
    }))
    .filter((v) => IMPACTS.indexOf(v.impact) >= min);
}
