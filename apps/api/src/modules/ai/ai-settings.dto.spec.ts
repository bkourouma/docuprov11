import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { TenantAdminAiBodyPipe, updateAiSettingsSchema } from './ai-settings.dto';

describe('updateAiSettingsSchema (part tenant, FR-057)', () => {
  it('accepte un corps partiel valide et un corps vide', () => {
    expect(updateAiSettingsSchema.safeParse({}).success).toBe(true);
    expect(updateAiSettingsSchema.safeParse({ mode: 2, maskingEnabled: true }).success).toBe(true);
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
    ['autoApplyThreshold', 0.8],
    ['timeoutSeconds', 30],
  ])('le champ réservé à l’exploitant « %s » : schéma 400, pipe 403', (field, value) => {
    expect(updateAiSettingsSchema.safeParse({ mode: 1, [field]: value }).success).toBe(false);
    expect(updateAiSettingsSchema.safeParse({ [field]: value }).success).toBe(false);
    const pipe = new TenantAdminAiBodyPipe();
    expect(() => pipe.transform({ mode: 1, [field]: value })).toThrow(ForbiddenException);
  });

  describe('TenantAdminAiBodyPipe', () => {
    const pipe = new TenantAdminAiBodyPipe();

    it('champ inconnu : 400 ; corps non objet : 400', () => {
      expect(() => pipe.transform({ mode: 1, inconnu: true })).toThrow(BadRequestException);
      for (const bad of [null, [], 'x', 3]) expect(() => pipe.transform(bad)).toThrow(BadRequestException);
    });

    it('valeur invalide d’un champ autorisé : 400 ; corps valide renvoyé tel quel', () => {
      expect(() => pipe.transform({ mode: 3 })).toThrow(BadRequestException);
      expect(pipe.transform({ mode: 2, maskingEnabled: true })).toEqual({ mode: 2, maskingEnabled: true });
    });
  });

  it.each([3, -1, '1'])('mode %p refusé', (v) => {
    expect(updateAiSettingsSchema.safeParse({ mode: v }).success).toBe(false);
  });

  it('maskingEnabled doit être un booléen', () => {
    expect(updateAiSettingsSchema.safeParse({ maskingEnabled: 'oui' }).success).toBe(false);
  });
});
