import { PartialType } from '@nestjs/mapped-types';
import { CreateTransactionPlanDto } from './create-transaction_plan.dto';

export class UpdateTransactionPlanDto extends PartialType(
  CreateTransactionPlanDto,
) {}
