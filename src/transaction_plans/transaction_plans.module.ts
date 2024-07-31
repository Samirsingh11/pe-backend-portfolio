import { Module } from '@nestjs/common';
import { TransactionPlansService } from './transaction_plans.service';
import { TransactionPlansController } from './transaction_plans.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TransactionPlan } from './entities/transaction_plan.entity';

@Module({
  imports: [TypeOrmModule.forFeature([TransactionPlan])],
  controllers: [TransactionPlansController],
  providers: [TransactionPlansService],
})
export class TransactionPlansModule {}
