import { expect, type Page } from '@playwright/test';

/**
 * Attend la fin de l'animation d'ouverture des modales. Avant, la cible d'un clic bouge encore et la
 * modale peut reprendre le focus au milieu d'une saisie (sensible sur une machine chargée).
 */
export async function modaleStable(page: Page): Promise<void> {
  await expect(page.locator('.ant-modal.ant-zoom-appear, .ant-modal.ant-zoom-enter')).toHaveCount(0);
}
