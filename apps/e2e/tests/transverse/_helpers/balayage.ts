/**
 * Ouverture d'une route de la table, commune aux balayages : un test par route.
 */
import type { Page } from '@playwright/test';
import { expect, inspecterEcran, test, type Langue } from '../../../fixtures';
import { ROUTES, type RouteE2E } from './routes';

/** Textes qui disent qu'un écran n'est pas celui attendu (dictionnaire du web). */
const ECRANS_D_ECHEC: Record<Langue, string[]> = {
  fr: [
    'Cette page n’existe pas',
    'Cet écran n’a pas pu s’afficher',
    'Accès refusé. Votre niveau d’accès ne permet pas de consulter cet écran.',
    'Votre session n’a pas pu être chargée',
  ],
  en: [
    'This page does not exist',
    'This screen could not be displayed',
    'Access denied. Your access level does not allow you to view this screen.',
    'Your session could not be loaded',
  ],
  es: [
    'Esta página no existe',
    'No se pudo mostrar esta pantalla',
    'Acceso denegado. Su nivel de acceso no permite ver esta pantalla.',
    'No se pudo cargar su sesión',
  ],
  ar: [
    'هذه الصفحة غير موجودة',
    'تعذّر عرض هذه الشاشة',
    'تم رفض الوصول. مستوى صلاحياتك لا يسمح بعرض هذه الشاشة.',
    'تعذّر تحميل جلستك',
  ],
};

/** Zone de contenu qui prouve que la coque de l'écran est montée. */
const CONTENU = { admin: '#contenu', exploitant: '#main-content', anonyme: '.da-login-card' } as const;

const IDENTITE = { admin: 'main', exploitant: 'operator', anonyme: 'anonymous' } as const;

export async function attendreEcran(page: Page, route: RouteE2E, url: string, langue: Langue): Promise<void> {
  const attendu = route.arrivee ?? url;
  await expect(page).toHaveURL((u) => u.pathname === attendu);
  await expect(page.locator(CONTENU[route.contexte ?? 'admin']).first()).toBeVisible();
  for (const texte of ECRANS_D_ECHEC[langue]) await expect(page.getByText(texte, { exact: true })).toHaveCount(0);
}

export interface Passe {
  id: string;
  nom: string;
  langue: Langue;
  viewport?: { width: number; height: number };
}

export function balayer(passe: Passe): void {
  test.use({ langue: passe.langue });
  for (const route of ROUTES) {
    test(`${passe.id} ${passe.nom} ${route.chemin}`, async ({ openPage, api, operatorApi, secondTenant, uniq }) => {
      const url = route.url ? await route.url({ api, operatorApi, secondTenant, uniq }) : route.chemin;
      const page = await openPage({ as: IDENTITE[route.contexte ?? 'admin'], viewport: passe.viewport });
      await page.goto(url);
      await attendreEcran(page, route, url, passe.langue);
      if (passe.langue === 'ar') await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
      const rapport = await inspecterEcran(page, `${passe.id} ${route.chemin}`, { ignorer: route.ignorer });
      expect(rapport.langue.slice(0, 2)).toBe(passe.langue);
      // L'écran d'échec peut n'apparaître qu'après le chargement : second contrôle, à l'état final.
      await attendreEcran(page, route, url, passe.langue);
    });
  }
}
