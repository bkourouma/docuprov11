import { Inject, Injectable, OnModuleDestroy, OnModuleInit, Optional } from '@nestjs/common';
import { createPrismaClient, type Prisma, type PrismaClient } from '@archivage/db';

// La fusion classe/interface est voulue : voir le commentaire de l'interface ci-dessous.
/* eslint-disable @typescript-eslint/no-unsafe-declaration-merging, @typescript-eslint/no-empty-object-type */

/** Jeton facultatif pour fournir des options au client (tests : `datasourceUrl` factice). */
export const PRISMA_CLIENT_OPTIONS = Symbol('PRISMA_CLIENT_OPTIONS');

/**
 * Fusion de déclaration : `PrismaService` porte les types du client Prisma (modèles,
 * `$transaction`, `$queryRaw`…). L'instance réelle est le client ÉTENDU, qui n'est pas une
 * sous-classe de `PrismaClient` ; l'extension de cloisonnement n'ajoute ni ne change aucun type,
 * donc on le type comme `PrismaClient` : le `tx` de `$transaction(async (tx) => …)` reste ainsi
 * assignable à `Prisma.TransactionClient` dans tous les modules.
 */
export interface PrismaService extends PrismaClient {}

/**
 * Client Prisma de l'application, injectable par la classe `PrismaService`.
 *
 * Le constructeur RENVOIE le client étendu (extension de cloisonnement toujours active, FR-013) :
 * l'instance injectée est ce client, enrichi des crochets de cycle de vie de Nest. Le client non
 * étendu n'est jamais exposé : il n'existe que dans `createPrismaClient`.
 */
@Injectable()
export class PrismaService implements OnModuleInit, OnModuleDestroy {
  constructor(@Optional() @Inject(PRISMA_CLIENT_OPTIONS) options?: Prisma.PrismaClientOptions) {
    const client = createPrismaClient(options);
    // Le client étendu est un proxy : on l'enveloppe pour ajouter les crochets sans le modifier.
    return new Proxy(client as unknown as PrismaClient, {
      get(target, prop, receiver) {
        if (prop === 'onModuleInit') return () => target.$connect();
        if (prop === 'onModuleDestroy') return () => target.$disconnect();
        return Reflect.get(target, prop, receiver) as unknown;
      },
    }) as unknown as this;
  }

  async onModuleInit(): Promise<void> {
    /* remplacé par le proxy du constructeur */
  }

  async onModuleDestroy(): Promise<void> {
    /* remplacé par le proxy du constructeur */
  }
}
