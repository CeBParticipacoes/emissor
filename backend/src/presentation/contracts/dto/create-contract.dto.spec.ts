
import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateContractDto } from './create-contract.dto.js';

describe('CreateContractDto', () => {
  const validInput = {
    customer: {
      name: 'Cliente Teste',
      document: '529.982.247-25',
      email: 'cliente@example.com',
    },
    description: 'Contrato de teste',
    totalAmountCents: 120000,
    installmentsCount: 12,
    dueDay: 10,
    firstDueDate: '2027-01-10',
    finePercent: 2,
    interestMonthlyPercent: 1,
  };

  async function validateInput(input: unknown) {
    const dto = plainToInstance(CreateContractDto, input);
    return validate(dto, { whitelist: true });
  }

  it('aceita dados válidos', async () => {
    const errors = await validateInput(validInput);

    expect(errors).toHaveLength(0);
  });

  it.each([12, 24, 36])(
    'aceita contratos com %i parcelas',
    async (installmentsCount) => {
      const errors = await validateInput({
        ...validInput,
        installmentsCount,
      });

      expect(errors).toHaveLength(0);
    },
  );

  it.each([6, 18, 48, 0, -12])(
    'rejeita quantidade inválida de parcelas: %i',
    async (installmentsCount) => {
      const errors = await validateInput({
        ...validInput,
        installmentsCount,
      });

      expect(errors.length).toBeGreaterThan(0);
    },
  );

  it.each([0, -1, 32, 1.5])(
    'rejeita dia de vencimento inválido: %s',
    async (dueDay) => {
      const errors = await validateInput({
        ...validInput,
        dueDay,
      });

      expect(errors.length).toBeGreaterThan(0);
    },
  );

  it.each([0, -100, 10.5, '120000'])(
    'rejeita valor total inválido: %s',
    async (totalAmountCents) => {
      const errors = await validateInput({
        ...validInput,
        totalAmountCents,
      });

      expect(errors.length).toBeGreaterThan(0);
    },
  );

  it('rejeita e-mail inválido', async () => {
    const errors = await validateInput({
      ...validInput,
      customer: {
        ...validInput.customer,
        email: 'email-invalido',
      },
    });

    expect(errors.length).toBeGreaterThan(0);
  });

  it('rejeita cliente ausente', async () => {
    const { customer, ...input } = validInput;
    const errors = await validateInput(input);

    expect(errors.length).toBeGreaterThan(0);
  });

  it('rejeita documento ausente', async () => {
    const errors = await validateInput({
      ...validInput,
      customer: {
        ...validInput.customer,
        document: undefined,
      },
    });

    expect(errors.length).toBeGreaterThan(0);
  });

  it('rejeita data de vencimento inválida', async () => {
    const errors = await validateInput({
      ...validInput,
      firstDueDate: 'data-invalida',
    });

    expect(errors.length).toBeGreaterThan(0);
  });

  it('rejeita taxas negativas', async () => {
    const errors = await validateInput({
      ...validInput,
      finePercent: -1,
    });

    expect(errors.length).toBeGreaterThan(0);
  });

  it('rejeita propriedades não declaradas no DTO', async () => {
    const dto = plainToInstance(CreateContractDto, {
      ...validInput,
      createdByUserId: 'usuario-nao-autorizado',
    });

    const errors = await validate(dto, { whitelist: true });

    expect(errors).toHaveLength(0);
    expect(dto).not.toHaveProperty('createdByUserId');
  });

    it.each(['', '   ', '\t', '\n'])(
    'rejeita nome vazio ou contendo apenas espaços: %s',
    async (name) => {
      const errors = await validateInput({
        ...validInput,
        customer: {
          ...validInput.customer,
          name,
        },
      });

      expect(errors.length).toBeGreaterThan(0);
    },
  );

  it.each(['', '   ', '\t', '\n'])(
    'rejeita documento vazio ou contendo apenas espaços: %s',
    async (document) => {
      const errors = await validateInput({
        ...validInput,
        customer: {
          ...validInput.customer,
          document,
        },
      });

      expect(errors.length).toBeGreaterThan(0);
    },
  );

  it.each(['', '   ', '\t', '\n'])(
    'rejeita descrição vazia ou contendo apenas espaços: %s',
    async (description) => {
      const errors = await validateInput({
        ...validInput,
        description,
      });

      expect(errors.length).toBeGreaterThan(0);
    },
  );
});
