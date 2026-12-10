import { Module } from '@nestjs/common';

import { CLOCK, SystemClock } from '../../application/ports/clock.js';
import { CreateContractUseCase } from '../../application/use-cases/create-contract.use-case.js';
import { GetContractByIdUseCase } from '../../application/use-cases/get-contract-by-id.use-case.js';
import { ListContractsUseCase } from '../../application/use-cases/list-contracts.use-case.js';
import { AuthModule } from '../auth/auth.module.js';
import { DatabaseModule } from '../../infra/database/database.module.js';
import { ContractsController } from './contracts.controller.js';

@Module({
  imports: [AuthModule, DatabaseModule],
  controllers: [ContractsController],
  providers: [
    {
      provide: CLOCK,
      useClass: SystemClock,
    },
    CreateContractUseCase,
    GetContractByIdUseCase,
    ListContractsUseCase,
  ],
})
export class ContractsModule {}
