import { type ArgumentsHost, Catch, type ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import type { Response } from 'express';
import { ZodError } from 'zod';
import { ASST_ERROR_HTTP_STATUS, AsstErrorCode, isAsstErrorCode, type AsstErrorBodyDto } from '@archivage/types';
import { currentLocale, translateKey } from '../../i18n';
import { AsstError } from './assistant.contracts';

const GENERIC_SERVER_MESSAGE = 'Internal server error';

/** Traduction EXACTE de la clé française (langue de la requête) ; repli : le texte d'origine. */
function tr(message: string): string {
  return translateKey(currentLocale(), message) ?? message;
}

/**
 * Corps d'une HttpException avec `message` traduit, comme le filtre global : 4xx traduit si la chaîne est une clé ;
 * 5xx : seul le message générique l'est. Le reste du corps est inchangé.
 */
function translatedHttpBody(status: number, body: string | object): string | object {
  const translatable = (m: string): boolean => status < 500 || m === GENERIC_SERVER_MESSAGE;
  if (typeof body === 'string') return translatable(body) ? tr(body) : body;
  const message = (body as { message?: unknown }).message;
  if (typeof message === 'string' && translatable(message)) return { ...body, message: tr(message) };
  if (Array.isArray(message)) {
    return { ...body, message: message.map((m) => (typeof m === 'string' && translatable(m) ? tr(m) : m)) };
  }
  return body;
}

/** `details.retryAfterSeconds` s'il est un entier >= 1, sinon `null`. */
function retryAfterSecondsOf(error: AsstError): number | null {
  const details: unknown = error.details;
  if (typeof details !== 'object' || details === null) return null;
  const value = (details as { retryAfterSeconds?: unknown }).retryAfterSeconds;
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 ? value : null;
}

/**
 * Filtre d'erreurs de /assistant/** :
 *  - `AsstError` -> `{statusCode, errorCode, message, details?, proposal?}` au statut de `ASST_ERROR_HTTP_STATUS` ;
 *    Sur un 429 avec `details.retryAfterSeconds` entier >= 1, l'en-tête `Retry-After` est ajouté (corps inchangé) ;
 *  - `ZodError` (validation hors pipe) -> 422 `invalid_input` ;
 *  - `HttpException` (401/403 du guard, etc.) -> même réponse que par défaut, `message` traduit (langue de la requête) ;
 *  - toute autre erreur (y compris un `errorCode` inconnu) -> 500 sans détail, cause journalisée côté serveur.
 */
@Catch()
export class AssistantErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger('Assistant');

  catch(exception: unknown, host: ArgumentsHost): void {
    const res = host.switchToHttp().getResponse<Response>();

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      res.status(status).json(translatedHttpBody(status, exception.getResponse()));
      return;
    }

    if (exception instanceof AsstError && isAsstErrorCode(exception.errorCode)) {
      const statusCode = ASST_ERROR_HTTP_STATUS[exception.errorCode];
      const body: AsstErrorBodyDto = { statusCode, errorCode: exception.errorCode, message: tr(exception.message) };
      if (exception.details !== undefined) body.details = exception.details;
      if (exception.proposal !== undefined) body.proposal = exception.proposal;
      const retryAfter = retryAfterSecondsOf(exception);
      if (statusCode === 429 && retryAfter !== null) res.setHeader('Retry-After', String(retryAfter));
      res.status(statusCode).json(body);
      return;
    }

    if (exception instanceof ZodError) {
      const body: AsstErrorBodyDto = {
        statusCode: ASST_ERROR_HTTP_STATUS[AsstErrorCode.InvalidInput],
        errorCode: AsstErrorCode.InvalidInput,
        message: tr('Requête invalide.'),
        details: exception.issues.map((i) => ({ path: i.path.join('.') || '(root)', message: i.message })),
      };
      res.status(body.statusCode).json(body);
      return;
    }

    this.logger.error(exception instanceof Error ? (exception.stack ?? exception.message) : String(exception));
    res.status(500).json({ statusCode: 500, message: tr(GENERIC_SERVER_MESSAGE) });
  }
}
