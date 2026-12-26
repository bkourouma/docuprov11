/** Arrivée dans l'application après un écran public (invitation, confirmation d'adresse). */
import type { Page } from '@playwright/test';
import { expect } from '../../../fixtures';

/**
 * L'écran `left` est quitté et la racine a mené à une page autorisée : ni la racine, ni la
 * connexion, ni un refus d'accès, et un titre de page affiché.
 */
export async function expectArrival(page: Page, left: RegExp): Promise<void> {
  await expect(page).not.toHaveURL(left);
  await expect.poll(() => new URL(page.url()).pathname).not.toMatch(/^\/(login)?$/);
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
  await expect(page.getByText(/Accès refusé/)).toHaveCount(0);
}
