
import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';

import {
  CONTRACT_REPOSITORY,
  CUSTOMER_REPOSITORY,
  type ContractRepository,
  type CustomerRepository,
} from '../ports/repositories.js';
import { CLOCK, type Clock } from '../ports/clock.js';
import { Customer } from '../../domain/entities/customer.js';
import { Contract } from '../../domain/entities/contract.js';
import { Installment } from '../../domain/entities/installment.js';
import { Document } from '../../domain/value-objects/document.js';
import { calculateInstallmentSchedule } from '../../domain/services/installment-schedule-calculator.js';

export interface CreateContractInput {
  customer: { name: string; document: string; email: string };
  description: string;
  totalAmountCents: number;
  installmentsCount: 12 | 24 | 36;
  dueDay: number;
  firstDueDate: Date;
  finePercent: number;
  interestMonthlyPercent: number;
  createdByUserId: string;
}

@Injectable()
export class CreateContractUseCase {
  constructor(
    @Inject(CUSTOMER_REPOSITORY)
    private readonly customers: CustomerRepository,
    @Inject(CONTRACT_REPOSITORY)
    private readonly contracts: ContractRepository,
    @Inject(CLOCK)
    private readonly clock: Clock,
  ) {}

  async execute(input: CreateContractInput): Promise<{ contractId: string }> {
    const document = Document.parse(input.customer.document);
    const now = this.clock.now();

    let customer = await this.customers.findByDocument(document.value);
    let newCustomer: Customer | undefined;

    if (!customer) {
      customer = new Customer(
        randomUUID(),
        input.customer.name,
        document.value,
        document.type,
        input.customer.email,
        now,
      );

      newCustomer = customer;
    }

    const contractId = randomUUID();

    const contract = new Contract(
      contractId,
      customer.id,
      input.description,
      input.totalAmountCents,
      input.installmentsCount,
      input.dueDay,
      input.firstDueDate,
      input.finePercent,
      input.interestMonthlyPercent,
      'ACTIVE',
      input.createdByUserId,
      now,
    );

    const schedule = calculateInstallmentSchedule({
      totalAmountCents: input.totalAmountCents,
      installmentsCount: input.installmentsCount,
      dueDay: input.dueDay,
      firstDueDate: input.firstDueDate,
    });

    const installments = schedule.map(
      (scheduledInstallment) =>
        new Installment(
          randomUUID(),
          contractId,
          scheduledInstallment.number,
          scheduledInstallment.amountCents,
          scheduledInstallment.dueDate,
          'PENDING',
          randomUUID(),
        ),
    );

    await this.contracts.saveWithInstallments(
      contract,
      installments,
      newCustomer,
    );

    return { contractId };
  }
}
