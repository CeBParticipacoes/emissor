
import { Inject, Injectable, NotFoundException } from '@nestjs/common';

import type { Contract } from '../../domain/entities/contract.js';

import {
  CONTRACT_REPOSITORY,
  type ContractRepository,
} from '../ports/repositories.js';

@Injectable()
export class GetContractByIdUseCase {
  constructor(
    @Inject(CONTRACT_REPOSITORY)
    private readonly contracts: ContractRepository,
  ) {}

  async execute(id: string): Promise<Contract> {
    const contract = await this.contracts.findById(id);

    if (!contract) {
      throw new NotFoundException('Contrato não encontrado');
    }

    return contract;
  }
}
