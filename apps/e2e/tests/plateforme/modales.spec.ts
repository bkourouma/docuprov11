/** Fenêtres de la console : à la fermeture, le focus revient au bouton qui les a ouvertes. */
import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../../fixtures';
import { openInvitedTenant } from './_helpers';

/** Ouvre au clavier, ferme par Échap puis par « Annuler » ; rien de saisi ne survit. */
async function checkFocusReturn(page: Page, opener: Locator, dialogName: string, field: string): Promise<void> {
  const dialog = page.getByRole('dialog', { name: dialogName });
  for (const close of ['escape', 'cancel'] as const) {
    await opener.focus();
    await opener.press('Enter');
    const input = dialog.getByLabel(field);
    await expect(input).toHaveValue('');
    await input.fill('saisie-abandonnee');
    if (close === 'escape') await input.press('Escape');
    else await dialog.getByRole('button', { name: 'Annuler' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(opener, `${dialogName} ${close}`).toBeFocused();
  }
}

test('PLA-71 le focus revient au bouton d’origine à la fermeture d’une fenêtre', async ({
  newTenant,
  openPage,
  operatorApi,
}) => {
  const tenant = await newTenant();
  const page = await openPage({ as: 'operator', path: '/platform/operators' });
  await checkFocusReturn(
    page,
    page.getByRole('button', { name: 'Ajouter un exploitant' }),
    'Ajouter un exploitant',
    'Identifiant',
  );

  await page.goto(`/platform/tenants/${tenant.tenantId}`);
  await checkFocusReturn(
    page,
    page.getByRole('button', { name: 'Suspendre', exact: true }),
    'Suspendre ce tenant',
    'Motif',
  );

  const invited = await openInvitedTenant(operatorApi);
  await page.goto(`/platform/tenants/${invited.tenantId}`);
  await checkFocusReturn(
    page,
    page.getByRole('button', { name: 'Inviter le premier compte administrateur' }),
    'Inviter le premier compte administrateur',
    'Adresse e-mail de la personne invitée',
  );
  await checkFocusReturn(
    page,
    page.getByRole('button', { name: 'Créer un compte direct' }),
    'Créer un compte direct',
    'Identifiant',
  );
});
