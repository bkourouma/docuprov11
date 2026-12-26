// Docu-Flow : libellés traduits (scénarios WF-85 et WF-86). La langue est portée par le cookie `docupro-locale`
// (apps/web/app/i18n/config.ts) : le poser dans le contexte du test ne modifie aucun état partagé.
// Titres attendus : apps/web/app/i18n/messages/**.

import type { Page } from '@playwright/test';
import { test, expect } from '../../../fixtures';
import { createPublishedDefinition, launchInstance, singleFormGraph } from '../_helpers/wf-api';
import { agentGraph } from '../_helpers/agents';

/** Marqueur d'interpolation resté tel quel à l'écran. */
const RAW_PLACEHOLDER = /\{(name|n|id|count|total|title|step|date|type|status|limit|scope|reason)\}/;

async function useLocaleCookie(page: Page, locale: 'en' | 'ar', baseURL: string): Promise<void> {
  await page.context().addCookies([{ name: 'docupro-locale', value: locale, url: baseURL }]);
}

test.describe('Docu-Flow : libellés traduits', () => {
  test('WF-85 En anglais, chaque écran Docu-Flow est titré et sans marqueur brut', async ({ page, api, uniq, baseURL }) => {
    const name = uniq('WF-85 Screen');
    const { definition } = await createPublishedDefinition(api, { name, graph: singleFormGraph() });
    const agent = await createPublishedDefinition(api, { name: uniq('WF-85 Agent'), graph: agentGraph() });
    const instance = await launchInstance(api, definition.wfDefinitionId);
    await useLocaleCookie(page, 'en', baseURL!);

    const screens: Array<[string, string]> = [
      ['/workflows', 'Task inbox'],
      ['/workflows/boite', 'Task inbox'],
      ['/workflows/lancer', 'Launch a workflow'],
      ['/workflows/instances', 'Workflow tracking'],
      [`/workflows/instances/${instance.wfInstanceId}`, name],
      ['/workflows/conception', 'Workflow design'],
      [`/workflows/conception/${definition.wfDefinitionId}`, name],
      [`/workflows/conception/${agent.definition.wfDefinitionId}/evaluation`, 'Agent evaluation'],
      [`/workflows/conception/${definition.wfDefinitionId}/outils`, `Allowed tools: ${name}`],
      ['/workflows/administration', 'Workflow administration'],
      ['/workflows/administration/plafonds', 'Caps and emergency stop'],
    ];
    for (const [path, title] of screens) {
      await test.step(path, async () => {
        await page.goto(path);
        await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
        await page.waitForLoadState('networkidle');
        await expect(page.locator('html')).toHaveAttribute('lang', 'en');
        await expect(page.locator('body')).not.toContainText(RAW_PLACEHOLDER);
      });
    }
  });

  test('WF-86 En arabe, l’interface passe de droite à gauche et les écrans sont titrés en arabe', async ({ page, baseURL }) => {
    await useLocaleCookie(page, 'ar', baseURL!);
    const screens: Array<[string, string]> = [
      ['/workflows/boite', 'صندوق وارد المهام'],
      ['/workflows/lancer', 'تشغيل سير عمل'],
      ['/workflows/conception', 'تصميم سير العمل'],
      ['/workflows/administration', 'إدارة عمليات سير العمل'],
      ['/workflows/administration/plafonds', 'السقوف والإيقاف الطارئ'],
    ];
    for (const [path, title] of screens) {
      await test.step(path, async () => {
        await page.goto(path);
        await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
        await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
      });
    }
  });
});
