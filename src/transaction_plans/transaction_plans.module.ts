import { Module } from '@nestjs/common';
import { TransactionPlansService } from './transaction_plans.service';
import { TransactionPlansController } from './transaction_plans.controller';

@Module({
  controllers: [TransactionPlansController],
  providers: [TransactionPlansService]
})
export class TransactionPlansModule {}
