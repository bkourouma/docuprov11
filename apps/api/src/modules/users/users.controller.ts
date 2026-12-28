import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthUser } from '../auth/auth.types';
import { MenuPermissionGuard } from '../auth/menu-permission.guard';
import { RequireMenu } from '../auth/require-menu.decorator';
import { SECURITY_MENUS } from '../access-inquiries/security.menus';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { UsersService } from './users.service';
import {
  assignGroupSchema,
  bulkConfidentialiteSchema,
  createGroupSchema,
  createUserSchema,
  resetPasswordSchema,
  updateUserSchema,
  type AssignGroupDto,
  type BulkConfidentialiteDto,
  type CreateGroupDto,
  type CreateUserDto,
  type ResetPasswordDto,
  type UpdateUserDto,
} from './users.dto';
import { ParseIdPipe } from '../../common/parse-id.pipe';

/**
 * Gestion des collaborateurs : accessible au menu « /admin/users » (ou admin) — lecture ET écriture.
 *
 * Quelques handlers élargissent ce défaut aux menus « Sécurité Documentaire » qui en dépendent :
 * la règle « accès au menu ⟹ accès aux données » vaut aussi pour les données d'un AUTRE écran dont
 * la page a besoin (sans quoi l'écran s'ouvre puis échoue en 403). L'élargissement reste
 * handler par handler et en LECTURE, plus la seule écriture que ces écrans pratiquent
 * (`PATCH /users/confidentialite`) : création, suppression, mot de passe, `isAdmin` et `roleId`
 * restent réservés au menu « Utilisateurs ».
 *
 * Le service reçoit l'acteur : agir sur un administrateur ou un titulaire du rôle système, changer
 * la qualité d'administrateur ou attribuer le rôle système exige d'être soi-même administrateur, et
 * nul ne se désactive ni ne se retire cette qualité.
 */
@UseGuards(MenuPermissionGuard)
@RequireMenu('/admin/users')
@Controller('users')
export class UsersController {
  constructor(private readonly service: UsersService) {}

  // Liste lue aussi par « Confidentialité des utilisateurs » (Sécurité Documentaire).
  @RequireMenu('/admin/users', SECURITY_MENUS.userConfidentiality)
  @Get()
  list() {
    return this.service.listUsers();
  }

  @Post()
  create(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(createUserSchema)) body: CreateUserDto,
  ) {
    return this.service.createUser(user, body);
  }

  /**
   * Affectation en masse du niveau de confidentialité — écran « Confidentialité des utilisateurs ».
   * Déclaré AVANT `@Patch(':id')` : Express essaie les routes dans l'ordre d'enregistrement, et
   * `:id` (ParseIdPipe) capturerait sinon « confidentialite » en 400.
   */
  @RequireMenu('/admin/users', SECURITY_MENUS.userConfidentiality)
  @Patch('confidentialite')
  setConfidentialite(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(bulkConfidentialiteSchema)) body: BulkConfidentialiteDto,
  ) {
    return this.service.setConfidentialite(user, body.userIds, body.confidentialiteId);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIdPipe) id: number,
    @Body(new ZodValidationPipe(updateUserSchema)) body: UpdateUserDto,
  ) {
    return this.service.updateUser(user, id, body);
  }

  @Delete(':id')
  remove(@CurrentUser() user: AuthUser, @Param('id', ParseIdPipe) id: number) {
    return this.service.deleteUser(user, id);
  }

  @Post(':id/disable')
  @HttpCode(200)
  disable(@CurrentUser() user: AuthUser, @Param('id', ParseIdPipe) id: number) {
    return this.service.disableUser(user, id);
  }

  @Post(':id/enable')
  @HttpCode(200)
  enable(@CurrentUser() user: AuthUser, @Param('id', ParseIdPipe) id: number) {
    return this.service.enableUser(user, id);
  }

  @Post(':id/close-sessions')
  @HttpCode(200)
  closeSessions(@CurrentUser() user: AuthUser, @Param('id', ParseIdPipe) id: number) {
    return this.service.closeSessions(user, id);
  }

  @Post(':id/reset-password')
  resetPassword(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIdPipe) id: number,
    @Body(new ZodValidationPipe(resetPasswordSchema)) body: ResetPasswordDto,
  ) {
    return this.service.resetPassword(user, id, body.newPassword);
  }

  @Post(':id/groups')
  assignGroup(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIdPipe) id: number,
    @Body(new ZodValidationPipe(assignGroupSchema)) body: AssignGroupDto,
  ) {
    return this.service.assignGroup(user, id, body.groupId, body.isDefault ?? false);
  }

  // Profils : depuis que « Sécurité type document par rôle » vise les rôles (2026-08-06), ce lookup
  // n'a plus qu'un consommateur hors « Utilisateurs » — l'onglet « Accès par Profil » d'un document,
  // qui n'est pas un écran du menu Sécurité. Défaut du contrôleur, donc.
  @Get('groups/all')
  listGroups() {
    return this.service.listGroups();
  }

  @Post('groups/all')
  createGroup(@Body(new ZodValidationPipe(createGroupSchema)) body: CreateGroupDto) {
    return this.service.createGroup(body.name);
  }
}
