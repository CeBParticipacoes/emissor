import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';

import type { Contract } from '../../domain/entities/contract.js';
import { CreateContractUseCase } from '../../application/use-cases/create-contract.use-case.js';
import { GetContractByIdUseCase } from '../../application/use-cases/get-contract-by-id.use-case.js';
import { ListContractsUseCase } from '../../application/use-cases/list-contracts.use-case.js';
import { CreateContractDto } from './dto/create-contract.dto.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';

interface AuthenticatedRequest extends Request {
  user: {
    sub: string;
  };
}

function toContractResponse(contract: Contract) {
  return {
    id: contract.id,
    customerId: contract.customerId,
    description: contract.description,
    totalAmountCents: contract.totalAmountCents,
    installmentsCount: contract.installmentsCount,
    dueDay: contract.dueDay,
    firstDueDate: contract.firstDueDate,
    status: contract.status,
    createdAt: contract.createdAt,
  };
}

@Controller('contracts')
@UseGuards(JwtAuthGuard)
export class ContractsController {
  constructor(
    private readonly createContract: CreateContractUseCase,
    private readonly listContracts: ListContractsUseCase,
    private readonly getContractById: GetContractByIdUseCase,
  ) {}

  @Post()
  async create(
    @Body() dto: CreateContractDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.createContract.execute({
      ...dto,
      firstDueDate: new Date(dto.firstDueDate),
      createdByUserId: request.user.sub,
    });
  }

  @Get()
  async list() {
    const contracts = await this.listContracts.execute();

    return contracts.map(toContractResponse);
  }

  @Get(':id')
  async getById(@Param('id') id: string) {
    const contract = await this.getContractById.execute(id);

    return toContractResponse(contract);
  }
}
