import { describe, expect, it, vi } from 'vitest';

import { Customer } from '../../domain/entities/customer.js';
import { Contract } from '../../domain/entities/contract.js';
import { Installment } from '../../domain/entities/installment.js';
import { DomainError } from '../../domain/errors/domain-error.js';
import { CreateContractUseCase } from './create-contract.use-case.js';

const FIXED_DATE = new Date('2026-01-01T12:00:00.000Z');
const FIRST_DUE_DATE = new Date('2026-02-10T00:00:00.000Z');
const VALID_DOCUMENT = '529.982.247-25';
const NORMALIZED_DOCUMENT = '52998224725';

function createCustomer(): Customer {
  return new Customer(
    'customer-existing-id',
    'Cliente Teste',
    NORMALIZED_DOCUMENT,
    'CPF',
    'cliente@teste.com',
    FIXED_DATE,
  );
}

function createInput(overrides: Record<string, unknown> = {}) {
  return {
    customer: {
      name: 'Cliente Teste',
      document: VALID_DOCUMENT,
      email: 'cliente@teste.com',
    },
    description: 'Contrato de teste',
    totalAmountCents: 120_000,
    installmentsCount: 12 as 12 | 24 | 36,
    dueDay: 10,
    firstDueDate: FIRST_DUE_DATE,
    finePercent: 2,
    interestMonthlyPercent: 1,
    createdByUserId: 'user-test-id',
    ...overrides,
  };
}

function buildUseCase(existingCustomer: Customer | null = null) {
  const customers = {
    findByDocument: vi.fn().mockResolvedValue(existingCustomer),
    save: vi.fn().mockResolvedValue(undefined),
  };

  const contracts = {
    findById: vi.fn(),
    list: vi.fn(),
    save: vi.fn(),
    saveWithInstallments: vi.fn().mockResolvedValue(undefined),
  };

  const clock = {
    now: vi.fn().mockReturnValue(FIXED_DATE),
  };

  const useCase = new CreateContractUseCase(
    customers,
    contracts,
    clock,
  );

  return { useCase, customers, contracts, clock };
}

describe('CreateContractUseCase', () => {
  it('cria cliente, contrato e 12 parcelas quando o cliente não existe', async () => {
    const { useCase, customers, contracts, clock } = buildUseCase();

    const result = await useCase.execute(createInput());

    expect(customers.findByDocument).toHaveBeenCalledWith(
      NORMALIZED_DOCUMENT,
    );
    expect(customers.save).not.toHaveBeenCalled();
    expect(contracts.saveWithInstallments).toHaveBeenCalledOnce();
    expect(clock.now).toHaveBeenCalledOnce();

    const [contract, installments, customer] =
      contracts.saveWithInstallments.mock.calls[0];

    expect(customer).toBeInstanceOf(Customer);
    expect(customer.documentValue).toBe(NORMALIZED_DOCUMENT);
    expect(customer.documentType).toBe('CPF');
    expect(contract).toBeInstanceOf(Contract);
    expect(contract.customerId).toBe(customer.id);
    expect(contract.status).toBe('ACTIVE');
    expect(contract.description).toBe('Contrato de teste');
    expect(contract.totalAmountCents).toBe(120_000);
    expect(contract.installmentsCount).toBe(12);
    expect(contract.dueDay).toBe(10);
    expect(contract.createdBy).toBe('user-test-id');
    expect(contract.createdAt).toEqual(FIXED_DATE);

    expect(installments).toHaveLength(12);
    expect(
      installments.every(
        (item: Installment) => item instanceof Installment,
      ),
    ).toBe(true);
    expect(
      installments.every(
        (item: Installment) => item.status === 'PENDING',
      ),
    ).toBe(true);
    expect(
      installments.reduce(
        (total: number, item: Installment) => total + item.amountCents,
        0,
      ),
    ).toBe(120_000);
    expect(
      installments.every(
        (item: Installment) => item.idempotencyKey.length > 0,
      ),
    ).toBe(true);
    expect(result.contractId).toBe(contract.id);
  });

  it('reutiliza o cliente existente sem criar outro', async () => {
    const existingCustomer = createCustomer();
    const { useCase, customers, contracts } =
      buildUseCase(existingCustomer);

    await useCase.execute(createInput());

    expect(customers.findByDocument).toHaveBeenCalledWith(
      NORMALIZED_DOCUMENT,
    );
    expect(customers.save).not.toHaveBeenCalled();

    const [contract, , customer] =
      contracts.saveWithInstallments.mock.calls[0];

    expect(contract.customerId).toBe(existingCustomer.id);
    expect(customer).toBeUndefined();
  });

  it.each([12, 24, 36] as const)(
    'gera corretamente %i parcelas',
    async (installmentsCount) => {
      const { useCase, contracts } = buildUseCase();

      await useCase.execute(createInput({ installmentsCount }));

      const [, installments] =
        contracts.saveWithInstallments.mock.calls[0];

      expect(installments).toHaveLength(installmentsCount);
      expect(
        installments.every(
          (item: Installment) => item.status === 'PENDING',
        ),
      ).toBe(true);
    },
  );

  it('distribui os centavos restantes sem alterar o valor total', async () => {
    const { useCase, contracts } = buildUseCase();

    await useCase.execute(
      createInput({
        totalAmountCents: 100_000,
        installmentsCount: 12,
      }),
    );

    const [, installments] =
      contracts.saveWithInstallments.mock.calls[0];

    expect(
      installments.reduce(
        (total: number, item: Installment) => total + item.amountCents,
        0,
      ),
    ).toBe(100_000);
  });

  it('gera vencimentos mensais a partir da primeira data informada', async () => {
    const { useCase, contracts } = buildUseCase();

    await useCase.execute(
      createInput({
        installmentsCount: 3,
        totalAmountCents: 1_200,
        dueDay: 31,
        firstDueDate: new Date('2026-01-01T00:00:00.000Z'),
      }),
    );

    const [, installments] =
      contracts.saveWithInstallments.mock.calls[0];

    expect(
      installments.map(
        (item: Installment) =>
          item.dueDate.toISOString().slice(0, 10),
      ),
    ).toEqual([
      '2026-01-31',
      '2026-02-28',
      '2026-03-31',
    ]);
  });

  it('gera vencimentos corretamente na virada do ano', async () => {
    const { useCase, contracts } = buildUseCase();

    await useCase.execute(
      createInput({
        installmentsCount: 2,
        totalAmountCents: 1_200,
        dueDay: 5,
        firstDueDate: new Date('2026-12-01T00:00:00.000Z'),
      }),
    );

    const [, installments] =
      contracts.saveWithInstallments.mock.calls[0];

    expect(
      installments.map(
        (item: Installment) =>
          item.dueDate.toISOString().slice(0, 10),
      ),
    ).toEqual(['2026-12-05', '2027-01-05']);
  });

  it('gera identificadores únicos para contrato e parcelas', async () => {
    const { useCase, contracts } = buildUseCase();

    await useCase.execute(createInput());

    const [contract, installments] =
      contracts.saveWithInstallments.mock.calls[0];

    const ids = installments.map(
      (item: Installment) => item.id,
    );
    const idempotencyKeys = installments.map(
      (item: Installment) => item.idempotencyKey,
    );

    expect(contract.id).toBeTruthy();
    expect(new Set(ids).size).toBe(installments.length);
    expect(new Set(idempotencyKeys).size).toBe(
      installments.length,
    );
    expect(ids).not.toContain(contract.id);
  });

  it('rejeita documento inválido sem persistir dados', async () => {
    const { useCase, customers, contracts } = buildUseCase();

    await expect(
      useCase.execute(
        createInput({
          customer: {
            name: 'Cliente Teste',
            document: '111.111.111-11',
            email: 'cliente@teste.com',
          },
        }),
      ),
    ).rejects.toThrow(DomainError);

    expect(customers.findByDocument).not.toHaveBeenCalled();
    expect(customers.save).not.toHaveBeenCalled();
    expect(contracts.saveWithInstallments).not.toHaveBeenCalled();
  });

  it('propaga erro ao persistir cliente, contrato e parcelas', async () => {
    const { useCase, contracts } = buildUseCase();

    contracts.saveWithInstallments.mockRejectedValue(
      new Error('Falha na persistência'),
    );

    await expect(
      useCase.execute(createInput()),
    ).rejects.toThrow('Falha na persistência');

    const [, , customer] =
      contracts.saveWithInstallments.mock.calls[0];

    expect(customer).toBeInstanceOf(Customer);
    expect(contracts.saveWithInstallments).toHaveBeenCalledOnce();
  });
});
