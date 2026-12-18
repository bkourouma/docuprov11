import type { MailInputationSystemTypes, SystemInputationCode } from './system-inputation-types';

/**
 * Double de test de `MailInputationSystemTypes` : sans surcharge, l'identifiant de chaque type
 * système est égal à son code (5/10/14/17), comme dans le tenant historique. `ids` permet de
 * simuler un autre tenant (identifiants différents) ou un type absent (`null`).
 */
export function fakeSystemTypes(
  ids: Partial<Record<SystemInputationCode, number | null>> = {},
): MailInputationSystemTypes {
  const all: Record<SystemInputationCode, number | null> = {
    5: 5,
    10: 10,
    14: 14,
    17: 17,
    ...ids,
  };
  return {
    idOf: jest.fn(async (code: SystemInputationCode) => all[code]),
    idsOf: jest.fn(async () => ({ ...all })),
    invalidate: jest.fn(),
  } as unknown as MailInputationSystemTypes;
}
