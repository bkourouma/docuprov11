import { type CustomDecorator, SetMetadata } from '@nestjs/common';

export const ALLOW_TENANT_SELECTION_KEY = 'allowTenantSelection';

/**
 * Route qui accepte le jeton de sélection (`typ: 'select'`) en plus d'un jeton de tenant :
 * `/auth/select-tenant`, `/auth/switch-tenant`, `/auth/tenants`. Toute autre route refuse le
 * jeton de sélection.
 */
export const AllowTenantSelection = (): CustomDecorator =>
  SetMetadata(ALLOW_TENANT_SELECTION_KEY, true);
