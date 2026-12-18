import { Module } from '@nestjs/common';
import { OperatorsController } from './operators.controller';
import { OperatorsService } from './operators.service';

/** Comptes exploitants (le journal de la plateforme est fourni par son module global). */
@Module({
  controllers: [OperatorsController],
  providers: [OperatorsService],
})
export class OperatorsModule {}
