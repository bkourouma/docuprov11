import 'reflect-metadata';
import { runAsTenant } from '@archivage/db';
import type { INestApplication, Provider, Type } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { NextFunction, Request, Response } from 'express';
import { AllExceptionsFilter } from '../../common/all-exceptions.filter';
import type { AuthUser } from './auth.types';

/** Tenant des requêtes de test. */
export const HTTP_TENANT_ID = 1;

export interface GuardedHttp {
  app: INestApplication;
  /** Identité portée par les requêtes suivantes. */
  signInAs(user: AuthUser): void;
}

/**
 * Sert un contrôleur en HTTP avec ses gardes réels et le filtre d'erreurs de l'application. Seule
 * l'authentification est simulée : l'identité est posée, dans le contexte de son tenant, comme le
 * font le middleware et le garde du jeton (couverts par `disabled-access.pipeline.spec.ts`).
 */
export async function createGuardedHttp(controller: Type<unknown>, providers: Provider[]): Promise<GuardedHttp> {
  let current: AuthUser | undefined;
  const ref = await Test.createTestingModule({ controllers: [controller], providers }).compile();
  const app = ref.createNestApplication({ logger: false });
  app.use((req: Request & { user?: AuthUser }, _res: Response, next: NextFunction) => {
    req.user = current;
    runAsTenant(HTTP_TENANT_ID, () => next());
  });
  app.useGlobalFilters(new AllExceptionsFilter());
  await app.init();
  return { app, signInAs: (user) => void (current = user) };
}

/** Ligne lue par `MenuPermissionGuard` : un rôle ordinaire portant les menus donnés. */
export const roleWithMenus = (menus: readonly string[]) => ({
  isAdmin: false,
  role: { isActive: true, isSystem: false, menus: menus.map((menuKey) => ({ menuKey })) },
});
