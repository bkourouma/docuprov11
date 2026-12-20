import { type CustomDecorator, SetMetadata } from '@nestjs/common';

export const PLATFORM_ROUTE_KEY = 'platformRoute';

/**
 * Route réservée à un jeton d'exploitant (`typ: 'platform'`, compte `isOperator`), exécutée en
 * contexte plateforme. Un jeton de tenant y est refusé, et inversement : la qualité d'exploitant
 * ne donne AUCUN droit dans un tenant (FR-040).
 */
export const PlatformRoute = (): CustomDecorator => SetMetadata(PLATFORM_ROUTE_KEY, true);
