import {
  IsDateString,
  IsDefined,
  IsEmail,
  IsIn,
  IsInt,
  IsNumber,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

class CreateContractCustomerDto {
  @IsString()
  @Matches(/\S/)
  @MaxLength(255)
  name!: string;

  @IsString()
  @Matches(/\S/)
  @MaxLength(18)
  document!: string;

  @IsEmail()
  @MaxLength(255)
  email!: string;
}

export class CreateContractDto {
  @IsDefined()
  @ValidateNested()
  @Type(() => CreateContractCustomerDto)
  customer!: CreateContractCustomerDto;

  @IsString()
  @Matches(/\S/)
  @MaxLength(255)
  description!: string;

  @IsInt()
  @Min(1)
  totalAmountCents!: number;

  @IsIn([12, 24, 36])
  installmentsCount!: 12 | 24 | 36;

  @IsInt()
  @Min(1)
  @Max(31)
  dueDay!: number;

  @IsDateString()
  firstDueDate!: string;

  @IsNumber()
  @Min(0)
  finePercent!: number;

  @IsNumber()
  @Min(0)
  interestMonthlyPercent!: number;
}