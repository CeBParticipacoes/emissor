import { describe, expect, it, vi } from 'vitest';
import { NotFoundException } from '@nestjs/common';

import { Contract } from '../../domain/entities/contract.js';
import { CreateContractUseCase } from '../../application/use-cases/create-contract.use-case.js';
import { GetContractByIdUseCase } from '../../application/use-cases/get-contract-by-id.use-case.js';
import { ListContractsUseCase } from '../../application/use-cases/list-contracts.use-case.js';

import { ContractsController } from './contracts.controller.js';

describe('ContractsController', () => {
  function createController(
    contracts: Contract[] = [],
    contract: Contract | null = null,
  ) {
    const createContract = {
      execute: vi.fn().mockResolvedValue({ contractId: 'contract-123' }),
    };

    const listContracts = {
      execute: vi.fn().mockResolvedValue(contracts),
    };

    const getContractById = {
      execute: vi.fn().mockImplementation(async () => {
        if (!contract) {
          throw new NotFoundException('Contrato não encontrado');
        }

        return contract;
      }),
    };

    const controller = new ContractsController(
      createContract as unknown as CreateContractUseCase,
      listContracts as unknown as ListContractsUseCase,
      getContractById as unknown as GetContractByIdUseCase,
    );

    return { controller, createContract, listContracts, getContractById };
  }

  const validInput = {
    customer: {
      name: 'Cliente Teste',
      document: '52998224725',
      email: 'cliente@example.com',
    },
    description: 'Contrato de teste',
    totalAmountCents: 120000,
    installmentsCount: 12 as const,
    dueDay: 10,
    firstDueDate: '2027-01-10T00:00:00.000Z',
    finePercent: 2,
    interestMonthlyPercent: 1,
  };

  function createContractEntity() {
    return new Contract(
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
  }

  it('deve criar um contrato com os dados recebidos e o usuário autenticado', async () => {
    const { controller, createContract } = createController();

    const result = await controller.create(validInput, {
      user: { sub: 'user-123' },
    } as never);

    expect(createContract.execute).toHaveBeenCalledWith({
      ...validInput,
      firstDueDate: new Date(validInput.firstDueDate),
      createdByUserId: 'user-123',
    });

    expect(result).toEqual({ contractId: 'contract-123' });
  });

  it('deve utilizar o ID do usuário autenticado em vez do ID enviado no corpo', async () => {
    const { controller, createContract } = createController();

    await controller.create(
      {
        ...validInput,
        createdByUserId: 'user-nao-autorizado',
      } as never,
      {
        user: { sub: 'user-autenticado' },
      } as never,
    );

    expect(createContract.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        createdByUserId: 'user-autenticado',
      }),
    );
  });

  it('deve converter firstDueDate de string para Date', async () => {
    const { controller, createContract } = createController();

    await controller.create(validInput, {
      user: { sub: 'user-123' },
    } as never);

    const input = createContract.execute.mock.calls[0][0];

    expect(input.firstDueDate).toBeInstanceOf(Date);
    expect(input.firstDueDate).toEqual(new Date(validInput.firstDueDate));
  });

  it('deve executar o CreateContractUseCase uma única vez', async () => {
    const { controller, createContract } = createController();

    await controller.create(validInput, {
      user: { sub: 'user-123' },
    } as never);

    expect(createContract.execute).toHaveBeenCalledTimes(1);
  });

  it('deve retornar os contratos com os campos esperados', async () => {
    const contract = createContractEntity();
    const { controller } = createController([contract]);

    await expect(controller.list()).resolves.toEqual([
      {
        id: 'contract-123',
        customerId: 'customer-123',
        description: 'Contrato de teste',
        totalAmountCents: 120000,
        installmentsCount: 12,
        dueDay: 10,
        firstDueDate: contract.firstDueDate,
        status: 'ACTIVE',
        createdAt: contract.createdAt,
      },
    ]);
  });

  it('deve retornar uma lista vazia quando não existirem contratos', async () => {
    const { controller } = createController();

    await expect(controller.list()).resolves.toEqual([]);
  });

  it('deve executar o ListContractsUseCase uma única vez', async () => {
    const { controller, listContracts } = createController();

    await controller.list();

    expect(listContracts.execute).toHaveBeenCalledTimes(1);
  });

  it('deve retornar um contrato pelo ID informado', async () => {
    const contract = createContractEntity();
    const { controller } = createController([], contract);

    await expect(controller.getById('contract-123')).resolves.toEqual({
      id: 'contract-123',
      customerId: 'customer-123',
      description: 'Contrato de teste',
      totalAmountCents: 120000,
      installmentsCount: 12,
      dueDay: 10,
      firstDueDate: contract.firstDueDate,
      status: 'ACTIVE',
      createdAt: contract.createdAt,
    });
  });

  it('deve consultar o caso de uso com o ID informado', async () => {
    const { controller, getContractById } = createController(
      [],
      createContractEntity(),
    );

    await controller.getById('contract-456');

    expect(getContractById.execute).toHaveBeenCalledWith('contract-456');
    expect(getContractById.execute).toHaveBeenCalledTimes(1);
  });

  it('deve propagar NotFoundException quando o contrato não existir', async () => {
    const { controller } = createController();

    await expect(controller.getById('contract-inexistente')).rejects.toThrow(
      'Contrato não encontrado',
    );
  });

  it('deve executar o GetContractByIdUseCase uma única vez', async () => {
    const { controller, getContractById } = createController(
      [],
      createContractEntity(),
    );

    await controller.getById('contract-123');

    expect(getContractById.execute).toHaveBeenCalledTimes(1);
  });
});
