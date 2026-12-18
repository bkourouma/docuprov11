import { Injectable, type NestMiddleware } from '@nestjs/common';
import { localeFromAcceptLanguage } from './config';
import { runWithLocale } from './locale-context';

interface MinimalRequest {
  headers: Record<string, string | string[] | undefined>;
}

/** Pose la langue de la requête (en-tête `Accept-Language`, repli français) pour toute la chaîne. */
@Injectable()
export class LocaleMiddleware implements NestMiddleware {
  use(req: MinimalRequest, _res: unknown, next: () => void): void {
    const locale = localeFromAcceptLanguage(req.headers['accept-language']);
    runWithLocale(locale, next);
  }
}
