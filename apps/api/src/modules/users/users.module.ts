import { Module } from '@nestjs/common';
import { AccountModule } from '../account/account.module';
import { AuthModule } from '../auth/auth.module';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

/** Collaborateurs d'un tenant ; la réinitialisation par lien vient du module des comptes. */
@Module({
  imports: [AuthModule, AccountModule],
  controllers: [UsersController],
  providers: [UsersService],
})
export class UsersModule {}
