import { Injectable } from '@nestjs/common';
import { CreateTransactionPlanDto } from './dto/create-transaction_plan.dto';
import { UpdateTransactionPlanDto } from './dto/update-transaction_plan.dto';

@Injectable()
export class TransactionPlansService {
  create(createTransactionPlanDto: CreateTransactionPlanDto) {
    return 'This action adds a new transactionPlan';
  }

  findAll() {
    return `This action returns all transactionPlans`;
  }

  findOne(id: number) {
    return `This action returns a #${id} transactionPlan`;
  }

  update(id: number, updateTransactionPlanDto: UpdateTransactionPlanDto) {
    return `This action updates a #${id} transactionPlan`;
  }

  remove(id: number) {
    return `This action removes a #${id} transactionPlan`;
  }
}
