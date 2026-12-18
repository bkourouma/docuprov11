import { updateAiSettingsSchema } from './ai-settings.dto';

describe('updateAiSettingsSchema (part tenant, FR-057)', () => {
  it('accepte un corps partiel valide et un corps vide', () => {
    expect(updateAiSettingsSchema.safeParse({}).success).toBe(true);
    expect(
      updateAiSettingsSchema.safeParse({
        mode: 2,
        maskingEnabled: true,
        autoApplyThreshold: 0.8,
        timeoutSeconds: 30,
      }).success,
    ).toBe(true);
  });

  it('refuse un champ inconnu (liste blanche stricte)', () => {
    expect(updateAiSettingsSchema.safeParse({ mode: 1, extra: 1 }).success).toBe(false);
  });

  it.each([
    ['provider', 'openai'],
    ['model', 'un-modele'],
    ['embeddingModel', 'un-modele'],
    ['embeddingDimension', 1024],
    ['endpoint', 'https://exemple.invalid/v1'],
    ['apiKeyRef', 'GED_AI_API_KEY'],
  ])('le champ réservé à l’exploitant « %s » est refusé', (field, value) => {
    expect(updateAiSettingsSchema.safeParse({ mode: 1, [field]: value }).success).toBe(false);
    expect(updateAiSettingsSchema.safeParse({ [field]: value }).success).toBe(false);
  });

  it.each([-0.01, 1.01])('autoApplyThreshold %p hors 0..1 refusé', (v) => {
    expect(updateAiSettingsSchema.safeParse({ autoApplyThreshold: v }).success).toBe(false);
  });

  it('autoApplyThreshold : bornes 0 et 1 et null acceptés', () => {
    for (const v of [0, 1, null]) {
      expect(updateAiSettingsSchema.safeParse({ autoApplyThreshold: v }).success).toBe(true);
    }
  });

  it.each([0, 601, 1.5, -1])('timeoutSeconds %p refusé', (v) => {
    expect(updateAiSettingsSchema.safeParse({ timeoutSeconds: v }).success).toBe(false);
  });

  it('timeoutSeconds : 1 et 600 acceptés', () => {
    expect(updateAiSettingsSchema.safeParse({ timeoutSeconds: 1 }).success).toBe(true);
    expect(updateAiSettingsSchema.safeParse({ timeoutSeconds: 600 }).success).toBe(true);
  });

  it.each([3, -1, '1'])('mode %p refusé', (v) => {
    expect(updateAiSettingsSchema.safeParse({ mode: v }).success).toBe(false);
  });

  it('maskingEnabled doit être un booléen', () => {
    expect(updateAiSettingsSchema.safeParse({ maskingEnabled: 'oui' }).success).toBe(false);
  });
});
