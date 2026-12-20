import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { ZodValidationPipe } from '../../../common/zod-validation.pipe';
import { AdminGuard } from '../../auth/admin.guard';
import { CurrentUser } from '../../auth/current-user.decorator';
import { requireTenantId, type AuthUser } from '../../auth/auth.types';
import { updateTenantProfileSchema, type UpdateTenantProfileDto } from './tenant-profile.dto';
import { TenantProfileService } from './tenant-profile.service';

/** Profil de l'organisation courante : administrateur du tenant seulement. Aucun identifiant en entrée. */
@UseGuards(AdminGuard)
@Controller('tenant/profile')
export class TenantProfileController {
  constructor(private readonly profile: TenantProfileService) {}

  @Get()
  get(@CurrentUser() user: AuthUser) {
    return this.profile.get(requireTenantId(user));
  }

  @Patch()
  update(
    @Body(new ZodValidationPipe(updateTenantProfileSchema)) body: UpdateTenantProfileDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.profile.update(requireTenantId(user), body, {
      userGroupId: user.userGroupId,
      actorFullName: user.fullName?.trim() || user.username,
    });
  }
}
