import { updateEmailTemplateSchema } from './email-template.dto';

describe('email-template.dto : adresse de contact', () => {
  it('refuse une chaîne qui n’est pas une adresse, accepte vide ou valide', () => {
    expect(updateEmailTemplateSchema.safeParse({ contactEmail: 'pas-une-adresse' }).success).toBe(false);
    expect(updateEmailTemplateSchema.parse({ contactEmail: '  ' }).contactEmail).toBeNull();
    expect(updateEmailTemplateSchema.parse({ contactEmail: ' a@exemple.ci ' }).contactEmail).toBe('a@exemple.ci');
  });
});
