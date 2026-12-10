
import { describe, expect, it, vi } from 'vitest';
import { NotFoundException } from '@nestjs/common';

import { Contract } from '../../domain/entities/contract.js';
import type { ContractRepository } from '../ports/repositories.js';

import { GetContractByIdUseCase } from './get-contract-by-id.use-case.js';

describe('GetContractByIdUseCase', () => {
  function createUseCase(contract: Contract | null = null) {
    const contracts = {
      findById: vi.fn().mockResolvedValue(contract),
    };

    const useCase = new GetContractByIdUseCase(
      contracts as unknown as ContractRepository,
    );

    return { useCase, contracts };
  }

  it('deve retornar o contrato quando ele existir', async () => {
    const contract = new Contract(
      'contract-123',
      'customer-123',
      'Contrato de teste',
      120000,
      12,
      10,
      new Date('2027-01-10T00:00:00.000Z'),
      2,
      1,
      'ACTIVE',
      'user-123',
      new Date('2026-11-25T12:00:00.000Z'),
    );

    const { useCase } = createUseCase(contract);

    await expect(useCase.execute('contract-123')).resolves.toBe(contract);
  });

  it('deve lançar NotFoundException quando o contrato não existir', async () => {
    const { useCase } = createUseCase();

    await expect(useCase.execute('contract-inexistente')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('deve consultar o repositório com o ID informado', async () => {
    const { useCase, contracts } = createUseCase();

    await useCase.execute('contract-123').catch(() => undefined);

    expect(contracts.findById).toHaveBeenCalledWith('contract-123');
    expect(contracts.findById).toHaveBeenCalledTimes(1);
  });

  it('deve propagar erros do repositório', async () => {
    const { useCase, contracts } = createUseCase();

    contracts.findById.mockRejectedValue(new Error('Erro de persistência'));

    await expect(useCase.execute('contract-123')).rejects.toThrow(
      'Erro de persistência',
    );
  });
});
