import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';
import { DataSource } from 'typeorm';

import { Customer } from '../../../domain/entities/customer.js';
import { Contract } from '../../../domain/entities/contract.js';
import { Installment } from '../../../domain/entities/installment.js';

import { ORM_ENTITIES } from '../entities/orm-entities.js';
import { ContractOrmEntity } from '../entities/contract.entity.js';
import { CustomerOrmEntity } from '../entities/customer.entity.js';
import { InstallmentOrmEntity } from '../entities/installment.entity.js';
import { UserOrmEntity } from '../entities/user.entity.js';

import { CreateTables1794316432987 } from '../migrations/1794316432987-CreateTables.js';
import { TypeOrmContractRepository } from './contract.repository.js';

const USER_ID = 'integration-user';
const NOW = new Date('2026-12-08T12:00:00.000Z');

const dataSource = new DataSource({
  type: 'postgres',
  host: 'localhost',
  port: 5434,
  username: 'emissor_test',
  password: 'emissor_test',
  database: 'emissor_test',
  synchronize: false,
  entities: ORM_ENTITIES,
  migrations: [CreateTables1794316432987],
});

let repository: TypeOrmContractRepository;

function createCustomer(id = 'customer-1'): Customer {
  return new Customer(
    id,
    'Cliente de Teste',
    '12345678901',
    'CPF',
    'cliente@teste.local',
    NOW,
  );
}

function createContract(
  customerId: string,
  id = 'contract-1',
): Contract {
  return new Contract(
    id,
    customerId,
    'Contrato de integração',
    120000,
    12,
    10,
    new Date('2027-01-10T12:00:00.000Z'),
    2,
    1,
    'ACTIVE',
    USER_ID,
    NOW,
  );
}

function createInstallment(
  contractId: string,
  id: string,
  number: number,
  idempotencyKey: string,
): Installment {
  return new Installment(
    id,
    contractId,
    number,
    10000,
    new Date('2027-01-10T12:00:00.000Z'),
    'PENDING',
    idempotencyKey,
  );
}

describe('TypeOrmContractRepository (integração)', () => {
  beforeAll(async () => {
    await dataSource.initialize();
    await dataSource.runMigrations();

    repository = new TypeOrmContractRepository(
      dataSource.getRepository(ContractOrmEntity),
      dataSource,
    );
  }, 30000);

  beforeEach(async () => {
    await dataSource.query(
      'TRUNCATE TABLE notifications, installments, contracts, customers, users CASCADE',
    );

    await dataSource.getRepository(UserOrmEntity).save({
      id: USER_ID,
      name: 'Usuário de Teste',
      email: 'integration-user@teste.local',
      passwordHash: 'test-password-hash',
      createdAt: NOW,
    });
  });

  afterAll(async () => {
    if (dataSource.isInitialized) {
      await dataSource.destroy();
    }
  });

  it('deve persistir cliente, contrato e parcelas na mesma transação', async () => {
    const customer = createCustomer();
    const contract = createContract(customer.id);

    const installments = [
      createInstallment(contract.id, 'installment-1', 1, 'key-1'),
      createInstallment(contract.id, 'installment-2', 2, 'key-2'),
    ];

    await repository.saveWithInstallments(
      contract,
      installments,
      customer,
    );

    expect(await dataSource.getRepository(CustomerOrmEntity).count()).toBe(1);
    expect(await dataSource.getRepository(ContractOrmEntity).count()).toBe(1);
    expect(await dataSource.getRepository(InstallmentOrmEntity).count()).toBe(2);
  });

  it('deve reverter cliente e contrato quando a gravação das parcelas falhar', async () => {
    const customer = createCustomer();
    const contract = createContract(customer.id);

    const installments = [
      createInstallment(contract.id, 'installment-1', 1, 'duplicate-key'),
      createInstallment(contract.id, 'installment-2', 2, 'duplicate-key'),
    ];

    await expect(
      repository.saveWithInstallments(
        contract,
        installments,
        customer,
      ),
    ).rejects.toThrow();

    expect(await dataSource.getRepository(CustomerOrmEntity).count()).toBe(0);
    expect(await dataSource.getRepository(ContractOrmEntity).count()).toBe(0);
    expect(await dataSource.getRepository(InstallmentOrmEntity).count()).toBe(0);
    expect(await dataSource.getRepository(UserOrmEntity).count()).toBe(1);
  });

  it('deve reutilizar cliente existente sem tentar cadastrá-lo novamente', async () => {
    const customer = createCustomer();

    await dataSource.getRepository(CustomerOrmEntity).save({
      id: customer.id,
      name: customer.name,
      documentValue: customer.documentValue,
      documentType: customer.documentType,
      email: customer.email,
      createdAt: customer.createdAt,
    });

    const contract = createContract(customer.id);

    const installments = [
      createInstallment(contract.id, 'installment-1', 1, 'key-1'),
    ];

    await repository.saveWithInstallments(contract, installments);

    expect(await dataSource.getRepository(CustomerOrmEntity).count()).toBe(1);
    expect(await dataSource.getRepository(ContractOrmEntity).count()).toBe(1);
    expect(await dataSource.getRepository(InstallmentOrmEntity).count()).toBe(1);
  });
});
