import { Injectable } from '@nestjs/common';
import { PrismaService } from '../modules/prisma/prisma.service';
import { type Locale, normalizeLocale } from './config';

/** Langue d'un utilisateur déjà chargé (`{ locale }`) : lecture pure, repli français. */
export function localeOfUserRecord(user: { locale?: string | null } | null | undefined): Locale {
  return normalizeLocale(user?.locale);
}

/**
 * Langue d'un utilisateur pour le code hors requête (e-mails, notifications, worker), à combiner
 * avec `tFor(locale, ...)`. Repli français si l'utilisateur est inconnu ou la lecture échoue.
 */
@Injectable()
export class UserLocaleService {
  constructor(private readonly prisma: PrismaService) {}

  /** `localeOfUser(42)` (lit `app_user.locale`) ou `localeOfUser(user)` (pas de requête si `user.locale` est présent). */
  async localeOfUser(userOrId: number | { userId?: number; locale?: string | null } | null | undefined): Promise<Locale> {
    if (userOrId === null || userOrId === undefined) return normalizeLocale(undefined);
    if (typeof userOrId === 'object' && userOrId.locale !== undefined) return localeOfUserRecord(userOrId);
    const userId = typeof userOrId === 'number' ? userOrId : userOrId.userId;
    if (userId === undefined) return normalizeLocale(undefined);
    try {
      const row = await this.prisma.appUser.findUnique({ where: { userId }, select: { locale: true } });
      return localeOfUserRecord(row);
    } catch {
      return normalizeLocale(undefined);
    }
  }
}
