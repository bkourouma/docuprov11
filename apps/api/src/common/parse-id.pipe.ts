import { BadRequestException, type PipeTransform } from '@nestjs/common';

/** Borne haute d'un identifiant entier (colonne INT4). */
export const INT4_MAX = 2_147_483_647;

/** Identifiant de chemin ou de requête : entier de 1 à `INT4_MAX`, sinon 400. */
export class ParseIdPipe implements PipeTransform<unknown, number> {
  transform(value: unknown): number {
    const id = typeof value === 'number' ? value : typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : NaN;
    if (!Number.isInteger(id) || id < 1 || id > INT4_MAX) {
      // Clé traduite par `AllExceptionsFilter`.
      throw new BadRequestException('Identifiant invalide');
    }
    return id;
  }
}
