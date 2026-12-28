import type { APIResponse } from '@playwright/test';
import { expect } from '../../../fixtures';

/** Vérifie un refus de l'API : statut et, le cas échéant, `errorCode`. Renvoie le corps. */
export async function expectRefusal(
  response: APIResponse,
  status: number,
  errorCode?: string,
): Promise<{ code: number; message: string; errorCode?: string }> {
  expect(response.status(), await response.text()).toBe(status);
  const body = (await response.json()) as { code: number; message: string; errorCode?: string };
  if (errorCode !== undefined) expect(body).toMatchObject({ errorCode });
  return body;
}
